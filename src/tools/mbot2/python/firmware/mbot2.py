"""Motordrehzahlen in U/min, Winkel in Grad, Strecken in cm."""
import math
import time
from _robot import read, write

def _ports(port, all_ok=True):
    label = str(port).lower()
    if label == "all" and all_ok:
        return (0, 1)
    if port == 1 or label == "em1":
        return (0,)
    if port == 2 or label == "em2":
        return (1,)
    raise ValueError("Motoranschluss EM1 oder EM2 erwartet")

def EM_set_speed(speed, port="all"):
    for motor in _ports(port):
        write(motor, speed)

def EM_set_power(power, port="all"):
    EM_set_speed(power * read(28) / 100, port)

def EM_stop(port="all"):
    EM_set_speed(0, port)

def EM_get_angle(port):
    return round(read(2 + _ports(port, False)[0]))

def EM_get_speed(port):
    return round(read(_ports(port, False)[0]))

def EM_get_power(port):
    return round(read(_ports(port, False)[0]) * 100 / read(28))

def EM_reset_angle(port="all"):
    for motor in _ports(port):
        write(2 + motor, 0)

def drive_speed(EM1_speed, EM2_speed):
    EM_set_speed(EM1_speed, 1)
    EM_set_speed(EM2_speed, 2)

def drive_power(EM1_power, EM2_power):
    EM_set_power(EM1_power, 1)
    EM_set_power(EM2_power, 2)

def _drive(left, right, t):
    drive_speed(left, -right)
    if t is not None and t != "null":
        time.sleep(t)
        EM_stop()

def forward(speed=50, t="null"):
    _drive(speed, speed, t)

def backward(speed=50, t="null"):
    forward(-speed, t)

def turn_right(speed=50, t="null"):
    _drive(speed, -speed, t)

def turn_left(speed=50, t="null"):
    turn_right(-speed, t)

def _move(angle, speed, port, direction):
    # Im letzten Zeitschritt die Drehzahl für den Restwinkel reduzieren.
    remaining = abs(angle)
    if not abs(speed) and remaining:
        raise ValueError("Für die Bewegung muss die Drehzahl größer als null sein")
    while remaining > 0.000001:
        rpm = min(abs(speed), read(28), remaining / (6 * read(9)))
        command = rpm if angle > 0 else -rpm
        if direction == "forward":
            forward(command)
        elif direction == "right":
            turn_right(command)
        else:
            EM_set_speed(command, port)
        time._tick()
        remaining -= rpm * 6 * read(9)
    EM_stop(port)

def straight(distance, speed=50):
    _move(distance * 360 / (math.pi * read(7)), speed, "all", "forward")

def turn(angle, speed=50):
    _move(angle * read(8) / read(7), speed, "all", "right")

def EM_turn(angle, speed, port="all"):
    _move(angle, speed, port, "motor")
