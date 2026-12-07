"""Phone-app switches -> live_system.py, over a UDP socket on this Mac only.

state_server.py checks the PIN and sends one command; the running camera loop applies
it and answers, so the app is told what really happened. Nothing is stored: a command
sent while the system is stopped is lost, never replayed at the next start.

    python manual_override.py        self-test
"""
import socket

APPLIANCES = ("light", "fan", "tv", "lamp", "ac")   # same order as live_system.py
FAN, AC = APPLIANCES.index("fan"), APPLIANCES.index("ac")
ADDR = ("127.0.0.1", 8765)


def apply(cmd, override, room_empty):
    """Change the sticky override list from 'tv 1', 'tv 0' or 'auto'.
    Returns 'ok', 'empty' (the empty-room reset would undo it at once) or 'bad'.
    'status' changes nothing and returns one character per appliance: - 0 1."""
    parts = cmd.split()
    if parts == ["status"]:
        return "".join("-" if o is None else str(o) for o in override)
    if parts == ["auto"]:
        override[:] = [None] * len(override)
        return "ok"
    if len(parts) != 2 or parts[0] not in APPLIANCES or parts[1] not in ("0", "1"):
        return "bad"
    if room_empty:
        return "empty"
    i = APPLIANCES.index(parts[0])
    override[i] = int(parts[1])
    if i == FAN and override[i]:
        override[AC] = 0          # the AC forces the fan off, so the newer tap must win
    return "ok"


def listen(addr=ADDR):
    """The live system's end. None if the port is taken: the camera loop still runs."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.bind(addr)
    except OSError as e:
        print(f"app switches unavailable: {e}")
        s.close()
        return None
    s.setblocking(False)
    return s


def poll(sock, handle):
    """Answer every waiting command with handle(cmd). Never blocks, and a socket
    problem never reaches the camera loop."""
    while sock:
        try:
            data, who = sock.recvfrom(64)
            sock.sendto(handle(data.decode(errors="replace")).encode(), who)
        except OSError:           # includes "nothing waiting"
            return


def send(cmd, addr=ADDR, timeout=2.0):
    """The server's end. The live system's reply, or None if it did not answer."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.settimeout(timeout)
        try:
            s.sendto(cmd.encode(), addr)
            return s.recv(64).decode()
        except OSError:
            return None


def _selftest():
    import threading
    import time
    o = [None] * 5
    assert apply("tv 1", o, False) == "ok" and o == [None, None, 1, None, None]
    assert apply("tv 0", o, False) == "ok" and o[2] == 0
    assert apply("ac 1", o, False) == "ok" and o[AC] == 1
    assert apply("fan 1", o, False) == "ok" and o[FAN] == 1 and o[AC] == 0
    assert apply("auto", o, True) == "ok" and o == [None] * 5       # allowed when empty
    assert apply("light 1", o, True) == "empty" and o == [None] * 5
    for junk in ("", "tv", "tv 2", "oven 1", "tv 1 1", "auto 1"):
        assert apply(junk, o, False) == "bad", junk
    assert o == [None] * 5
    assert apply("status", o, True) == "-----"
    assert apply("status", [1, None, 0, None, None], False) == "1-0--"

    server = listen(("127.0.0.1", 0))
    addr = server.getsockname()
    poll(server, lambda c: "ok")                                    # nothing waiting: returns
    stop = False

    def loop():
        while not stop:
            poll(server, lambda c: apply(c, o, False))
            time.sleep(0.01)

    t = threading.Thread(target=loop)
    t.start()
    assert send("lamp 1", addr) == "ok" and o[3] == 1
    stop = True
    t.join()
    assert send("lamp 0", addr, timeout=0.2) is None                # loop gone: no answer
    server.close()
    print("selftest ok")


if __name__ == "__main__":
    _selftest()
