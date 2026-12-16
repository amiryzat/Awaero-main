"""
LED-only test for the model house. The motor is never run.

    venv/bin/python scripts/led_test.py          each LED, then all five together, repeating
    venv/bin/python scripts/led_test.py yellow   yellow LED only

Ctrl+C turns everything off.
"""

import signal
import subprocess
import sys
import time

from hardware_test import LEDS, OFF, YELLOW_ONLY, Actuator, send

ALL_ON = (1, 2, 1, 1, 1)        # 2, not 1, in the fan place: yellow without the motor


def main():
    yellow = sys.argv[1:] == ["yellow"]
    if sys.argv[1:] and not yellow:
        sys.exit(__doc__)
    if subprocess.run(["pgrep", "-f", r"live_system\.py"], capture_output=True).returncode == 0:
        sys.exit("live_system.py is running. Stop it first.")
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, signal.default_int_handler)
    act = Actuator()
    if not act.ser:
        sys.exit("No Arduino found. Check the USB cable.")
    steps = [("yellow", YELLOW_ONLY)] if yellow else LEDS + [("ALL FIVE", ALL_ON)]
    try:
        while True:
            for name, appl in steps:
                print(name, flush=True)
                for _ in range(2):      # resend each second: the board turns off after 10 s quiet
                    send(act, appl)
                    time.sleep(1)
    except KeyboardInterrupt:
        print("stopped")
    finally:
        act.set(*OFF)
        act.close()


if __name__ == "__main__":
    main()
