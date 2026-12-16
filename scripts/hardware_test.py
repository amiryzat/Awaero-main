"""
Bench test for the model house: LEDs, LCD, OLED and fan. No camera, no AI.

    venv/bin/python scripts/hardware_test.py          all parts, fan last
    venv/bin/python scripts/hardware_test.py led      or: lcd, oled, fan
    venv/bin/python scripts/hardware_test.py selftest

Ctrl+C stops everything. If the motor keeps running after that, pull the battery.
"""

import os
import signal
import subprocess
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from display_node import LcdDisplay          # noqa: E402
from serial_actuator import Actuator         # noqa: E402

# order on the wire: light, fan, tv, lamp, ac
OFF = (0, 0, 0, 0, 0)
TV = (0, 0, 1, 0, 0)
FAN = (0, 1, 0, 0, 0)
YELLOW_ONLY = (0, 2, 0, 0, 0)       # firmware: fan value 2 = yellow LED, motor off
LEDS = [("white (light)", (1, 0, 0, 0, 0)), ("yellow (no motor)", YELLOW_ONLY), ("red (TV)", TV),
        ("green (lamp)", (0, 0, 0, 1, 0)), ("blue (AC)", (0, 0, 0, 0, 1))]


def steps(part):
    """(seconds, appliances, LCD line 1, LCD line 2) for the chosen part."""
    lcd = [(3, OFF, "LCD TEST", "ABCDEFGHIJKLMNOP"), (3, OFF, "LCD TEST", "0123456789+-")]
    led = [(2, v, "LED TEST", name) for name, v in LEDS]
    oled = [(5, TV, "OLED TEST", "look for AWAERO")]
    fan = [(1, FAN, "FAN+YELLOW TEST", f"count {i}") for i in range(10)]
    fan += [(5, OFF, "FAN STOPPED", "motor still?")]
    parts = {"lcd": lcd, "led": led, "oled": oled, "fan": fan,
             "all": lcd + led + oled + fan}
    return parts[part]


def send(act, appl):
    if 2 in appl:                           # Actuator.set() would turn the 2 into a 1
        act.ser.write((",".join(map(str, appl)) + "\n").encode())
    else:
        act.set(*appl)


def run(part, act, lcd, sleep=time.sleep):
    try:
        for seconds, appl, top, bottom in steps(part):
            print(f"{top}: {bottom}")
            for _ in range(seconds):        # resend each second: the board turns off after 10 s quiet
                send(act, appl)
                lcd.show(top, bottom)
                sleep(1)
    except KeyboardInterrupt:
        print("stopped")
    finally:
        act.set(*OFF)
        lcd.close()                          # LCD backlight off
        act.close()


def selftest():
    class Fake:
        def __init__(self):
            self.sent = []

        def set(self, *v):
            self.sent.append(v)

        @property
        def ser(self):
            return self

        def write(self, line):
            self.sent.append(tuple(int(x) for x in line.split(b",")))

        def show(self, *a):
            pass

        def close(self):
            pass

    for part in ("lcd", "led", "oled", "fan", "all"):
        f = Fake()
        run(part, f, f, sleep=lambda s: None)
        assert f.sent[-1] == OFF, part                      # always ends with everything off
        assert any(v[1] == 1 for v in f.sent) == (part in ("fan", "all")), part   # motor only on request
        assert (YELLOW_ONLY in f.sent) == (part in ("led", "all")), part

    def interrupt(_):
        raise KeyboardInterrupt

    f = Fake()
    run("fan", f, f, sleep=interrupt)
    assert f.sent == [FAN, OFF]
    print("selftest ok")


def main():
    part = sys.argv[1] if len(sys.argv) > 1 else "all"
    if part == "selftest":
        return selftest()
    if part not in ("lcd", "led", "oled", "fan", "all"):
        sys.exit(__doc__)
    if subprocess.run(["pgrep", "-f", r"live_system\.py"], capture_output=True).returncode == 0:
        sys.exit("live_system.py is running. Stop it first.")
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, signal.default_int_handler)
    act = Actuator()
    if not act.ser:
        sys.exit("No Arduino found. Check the USB cable.")
    run(part, act, LcdDisplay(ser=act.ser))


if __name__ == "__main__":
    main()
