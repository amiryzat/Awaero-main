/*
  room_node - ONE Arduino drives the appliance LEDs, the 16x2 I2C LCD, AND a
  0.96" SH1106 OLED that represents the TV screen.

  Appliances (5): light, fan, tv, desk lamp, aircond.
    pin 9  light    pin 10 fan    pin 11 tv    pin 8 desk lamp    pin 7 aircond
  OLED (TV display): software I2C on pins 12 (SDA) and 13 (SCL).
  Fan: DC motor through an IRF520 MOSFET module, signal on pin 3 (PWM).

  Protocol over USB serial (9600 baud), one line per message:
    "1,0,1,1,0\n"       LEDs in order light,fan,tv,lamp,ac (0/1 each). Fewer
                        values is fine. The FAN value also runs the DC motor:
                        fan=1 spins it up slowly then holds a steady speed,
                        fan=0 stops it, fan=2 lights the fan LED only.
                        The TV value (index 2) also drives the OLED: tv=1 shows
                        content, tv=0 blanks the screen.
    "top line|bottom\n" LCD: two lines of text; the Mac formats it.

  The LCD is on hardware I2C (A4/A5, addr 0x27).
  The OLED is on software I2C (pins 12/13) so the two libraries don't clash.
*/

#include <Wire.h>
#include <avr/wdt.h>
#include <LiquidCrystal_I2C.h>
#include <U8g2lib.h>

// Hardware watchdog (2026-12-09): if the program freezes (the motor's electrical noise
// froze the I2C bus in the first fan tests, so the Mac's "all off" was never heard), the
// chip resets itself after 2 s and every output comes back OFF. Checked on this board with
// a throwaway sketch: freeze at 5.0 s, reboot 2.2 s later, three times, no reset loop.
void clear_wdt_after_reset(void) __attribute__((naked)) __attribute__((section(".init3")));
void clear_wdt_after_reset(void) { MCUSR = 0; wdt_disable(); }

// Appliance order: light, fan, tv, lamp, ac
const int PINS[] = {9, 10, 11, 8, 7};
const int NPINS = 5;
const int FAN_IDX = 1;               // which appliance also drives the DC motor
const int TV_IDX = 2;                // which appliance also drives the OLED
const uint8_t LCD_ADDR = 0x27;
const unsigned long TIMEOUT_MS = 10000;

// DC fan: PWM on pin 3 into the MOSFET gate. Like a house fan: a short kick to get the
// shaft turning, then a slow speed, a gentle ramp up, and a steady cruise.
// Real motors need tuning on the bench: raise START if it stalls at the start, lower
// STEADY if it is still too fast (0-255 of full power; the IRF520 on 5V is not fully on).
const uint8_t  MOTOR_PIN = 3;
const uint8_t  MOTOR_KICK   = 200;           // brief boost to overcome the stiction
const unsigned long MOTOR_KICK_MS = 250;
const uint8_t  MOTOR_START  = 90;            // power right after the kick
const uint8_t  MOTOR_STEADY = 140;           // cruising power
const unsigned long MOTOR_RAMP_MS = 80;      // +1 power every 80 ms (about 4 s to cruise)
uint8_t motorDuty = 0;
unsigned long motorStartMs = 0, motorLastRampMs = 0;

LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
// Software I2C: SCL=pin13, SDA=pin12 (separate from LCD on A4/A5)
U8G2_SH1106_128X64_NONAME_1_SW_I2C oled(U8G2_R0, /*clock=*/13, /*data=*/12);

bool hasLcd = false;
bool hasOled = false;
bool fanOn = false;
bool tvOn = false;
bool tvChanged = true;               // redraw on first loop
char buf[40];
uint8_t n = 0;
unsigned long lastText = 0;
bool stale = false;
unsigned long lastRx = 0;           // last complete line of ANY kind from the Mac
bool idleOff = false;                // outputs already forced off by the watchdog
bool lcdOff = false;                 // the Mac switched the LCD off: leave it dark
bool screenRecover = false;          // fan ran: re-init the screens once it stops

void row(uint8_t r, const char* s) {
  if (!hasLcd) return;
  lcd.setCursor(0, r);
  uint8_t i = 0;
  for (; s[i] && i < 16; i++) lcd.print(s[i]);
  for (; i < 16; i++) lcd.print(' ');
}

void runFan() {
  if (!fanOn) { analogWrite(MOTOR_PIN, 0); return; }
  unsigned long now = millis();
  if (now - motorStartMs < MOTOR_KICK_MS) { analogWrite(MOTOR_PIN, MOTOR_KICK); return; }
  if (motorDuty < MOTOR_STEADY && now - motorLastRampMs >= MOTOR_RAMP_MS) {
    motorLastRampMs = now;
    motorDuty++;
  }
  analogWrite(MOTOR_PIN, motorDuty);
}

void handleLine() {
  buf[n] = 0;
  lastRx = millis();
  idleOff = false;
  char* sep = strchr(buf, '|');
  if (sep) {                         // LCD text
    *sep++ = 0;
    if (buf[0] == '\0' && sep[0] == '\0') {   // empty "|" = turn LCD off
      lcdOff = true;
      if (hasLcd) { lcd.noBacklight(); lcd.clear(); }
    } else {
      lcdOff = false;
      if (hasLcd) lcd.backlight();             // restore after a previous off
      row(0, buf);
      row(1, sep);
    }
    lastText = millis();
    stale = false;
    return;
  }
  if (strchr(buf, ',')) {            // LED command "a,b,c,..." in pin order
    char* p = buf;
    for (int i = 0; i < NPINS && p; i++) {
      int v = atoi(p);
      digitalWrite(PINS[i], v ? HIGH : LOW);
      if (i == FAN_IDX) {            // the fan value also runs the DC motor
        bool spin = (v == 1);        // 2 = yellow LED only, motor off (bench test)
        if (spin && !fanOn) { motorStartMs = millis(); motorLastRampMs = motorStartMs; motorDuty = MOTOR_START; }  // each start: kick, then slow ramp
        fanOn = spin;
      }
      if (i == TV_IDX) {
        bool now = v;
        if (now != tvOn) { tvOn = now; tvChanged = true; }
      }
      char* c = strchr(p, ',');
      p = c ? c + 1 : 0;
    }
  }
}

void setup() {
  for (int i = 0; i < NPINS; i++) pinMode(PINS[i], OUTPUT);
  pinMode(MOTOR_PIN, OUTPUT);
  analogWrite(MOTOR_PIN, 0);
  wdt_enable(WDTO_2S);               // from here a freeze resets the chip, setup included
  Serial.begin(9600);

  Wire.begin();
  Wire.setWireTimeout(3000, true);   // a noisy I2C bus can no longer block forever; reset the bus instead
  Wire.beginTransmission(LCD_ADDR);
  hasLcd = (Wire.endTransmission() == 0);
  if (hasLcd) {
    lcd.init();
    lcd.backlight();
    row(0, "Smart Power FYP");
    row(1, "waiting for Mac");
  }
  wdt_reset();
  // OLED on software I2C (pins 12/13), begin() always succeeds
  oled.begin();
  hasOled = true;
  lastText = millis();
  lastRx = millis();
}

void loop() {
  wdt_reset();                       // proves the loop is still running
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') {
      handleLine();
      n = 0;
    } else if (c != '\r' && n < sizeof(buf) - 1) {
      buf[n++] = c;
    }
  }
  runFan();                          // non-blocking: updates the PWM when due

  // OLED TV screen: redraw only when the tv state changes.
  // The page-buffer loop blocks while bit-banging software I2C, so drain the
  // serial buffer between pages to avoid losing bytes from the Mac.
  if (hasOled && tvChanged) {
    tvChanged = false;
    oled.firstPage();
    do {
      wdt_reset();                   // the page loop is slow: keep the watchdog fed
      if (tvOn) {
        oled.setFont(u8g2_font_ncenB14_tr);
        oled.drawStr(30, 30, "AWAERO");
        oled.setFont(u8g2_font_6x10_tr);
        oled.drawStr(40, 50, "TV is ON");
      }
      // drain serial between pages so the 64-byte AVR buffer doesn't overflow
      while (Serial.available()) {
        char c = Serial.read();
        if (c == '\n') { handleLine(); n = 0; }
        else if (c != '\r' && n < sizeof(buf) - 1) buf[n++] = c;
      }
    } while (oled.nextPage());
  }

  // Watchdog: if the Mac goes quiet (quit, crash, cable out) turn every appliance off,
  // so nothing stays lit. The Mac sends a heartbeat every 3 s while it runs.
  if (!idleOff && millis() - lastRx > TIMEOUT_MS) {
    for (int i = 0; i < NPINS; i++) digitalWrite(PINS[i], LOW);
    fanOn = false;
    if (tvOn) { tvOn = false; tvChanged = true; }
    idleOff = true;
  }

  if (hasLcd && !lcdOff && !stale && millis() - lastText > TIMEOUT_MS) {
    row(0, "NO SIGNAL");
    row(1, "Mac not sending");
    stale = true;
  }

  // Motor noise can scramble the screens or leave the I2C bus stuck. Recover once,
  // after the fan stops: 9 SCL clocks free SDA, then re-init both screens.
  // ponytail: nothing recovers while the fan spins; a flyback diode is the real fix.
  if (fanOn) screenRecover = true;
  else if (screenRecover && !lcdOff) {
    screenRecover = false;
    if (hasLcd) {
      TWCR = 0;                          // disable the TWI hardware
      pinMode(A4, INPUT_PULLUP);         // release SDA
      pinMode(A5, OUTPUT);               // drive SCL
      for (uint8_t i = 0; i < 9; i++) {
        digitalWrite(A5, LOW);  delayMicroseconds(5);
        digitalWrite(A5, HIGH); delayMicroseconds(5);
      }
      Wire.begin();
      Wire.setWireTimeout(3000, true);
      lcd.init();                        // blocks about 1 s
      lcd.backlight();
    }
    wdt_reset();
    oled.begin();
    tvChanged = true;
  }
}
