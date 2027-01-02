from _robot import read, step

def time():
    return read(5)

def ticks_ms():
    return int(time() * 1000)

def ticks_diff(end, start):
    return end - start

def _tick():
    step(0)

def sleep(seconds):
    if seconds < 0:
        raise ValueError("Die Wartezeit darf nicht negativ sein")
    step(time() + seconds)

def sleep_ms(ms):
    sleep(ms / 1000)
