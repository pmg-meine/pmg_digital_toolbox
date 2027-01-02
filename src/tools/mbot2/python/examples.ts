import { displayExamples } from './display/examples';

export const pythonExamples = {
  movement: {
    title: 'Geradeaus fahren',
    source: `import event, mbot2, mbuild, time

@event.start
def on_start():
    # Zwei Sekunden vorwärts fahren
    mbot2.forward(50)
    time.sleep(2)
    mbot2.EM_stop("all")
    print("Abstand in cm", mbuild.ultrasonic2.get(1))
`,
  },
  obstacle: {
    title: 'Hindernis erkennen',
    source: `import event, mbot2, mbuild, time

@event.start
def on_start():
    # Wähle das Szenario „Hindernis“.
    mbot2.forward(40)
    while mbuild.ultrasonic2.get(1) > 15:
        time.sleep(0.02)
    mbot2.EM_stop("all")
    print("Angehalten!")
`,
  },
  line: {
    title: 'Linie folgen',
    source: `import event, mbot2, mbuild, time

@event.start
def on_start():
    # Wähle das Szenario „Linienparcours“.
    # EM2 ist spiegelverkehrt eingebaut.
    sensor = mbuild.quad_rgb_sensor
    while True:
        if sensor.is_line("L2", 1):
            mbot2.drive_speed(5, -65)
        elif sensor.is_line("R2", 1):
            mbot2.drive_speed(65, -5)
        elif sensor.is_line("L1", 1) and not sensor.is_line("R1", 1):
            mbot2.drive_speed(25, -45)
        elif sensor.is_line("R1", 1) and not sensor.is_line("L1", 1):
            mbot2.drive_speed(45, -25)
        else:
            mbot2.drive_speed(35, -35)
        time.sleep(0.016)
`,
  },
  buttons: {
    title: 'CyberPi bedienen',
    source: `import event, cyberpi

@event.start
def on_start():
    cyberpi.display.show_label("Drücke A oder B", 16, "center")

@event.is_press("a")
def rot():
    cyberpi.led.on(255, 0, 0)
    cyberpi.display.show_label("Rot", 16, "center")
    print("Taste A")

@event.is_press("b")
def blau():
    cyberpi.led.on(0, 80, 255)
    cyberpi.display.show_label("Blau", 16, "center")
    print("Taste B")

@event.is_press("middle")
def aus():
    cyberpi.led.off()
    cyberpi.display.clear()
`,
  },
  parallel: {
    title: 'Zwei Aufgaben gleichzeitig',
    source: `import event, cyberpi, time

@event.start
def blinken():
    while True:
        cyberpi.led.on(0, 0, 255)
        time.sleep(0.5)
        cyberpi.led.on(0, 255, 0)
        time.sleep(0.5)

@event.start
def zaehlen():
    zahl = 0
    while True:
        zahl += 1
        print(zahl)
        time.sleep(1)
`,
  },
  driveButtons: {
    title: 'Roboter mit Tasten steuern',
    source: `import event, mbot2

# Der Roboter fährt nach dem Loslassen weiter. Mit B hältst du an.
@event.is_press("a")
def losfahren():
    mbot2.forward(40)

@event.is_press("b")
def anhalten():
    mbot2.EM_stop("all")
`,
  },
  joystick: {
    title: 'Joystick-Steuerung',
    source: `import event, mbot2, cyberpi

# Die Bewegung bleibt bis zum nächsten Befehl aktiv.
# Drücke die Mitte, um anzuhalten.
@event.is_press("up")
def vor():
    mbot2.forward(40)
    cyberpi.display.show_label("Vorwärts", 16, "center")

@event.is_press("down")
def zurueck():
    mbot2.backward(40)
    cyberpi.display.show_label("Rückwärts", 16, "center")

@event.is_press("left")
def links():
    mbot2.turn_left(25)
    cyberpi.display.show_label("Links", 16, "center")

@event.is_press("right")
def rechts():
    mbot2.turn_right(25)
    cyberpi.display.show_label("Rechts", 16, "center")

@event.is_press("middle")
def anhalten():
    mbot2.EM_stop("all")
    cyberpi.display.show_label("Stopp", 16, "center")
`,
  },
  counter: {
    title: 'Gemeinsamer Zähler',
    source: `import event, time, cyberpi

zaehler = 0

@event.start
def zaehlen():
    global zaehler
    while True:
        zaehler += 1
        time.sleep(1)

@event.start
def anzeigen():
    while True:
        print(zaehler)
        time.sleep(0.5)

@event.is_press("a")
def zuruecksetzen():
    global zaehler
    zaehler = 0

@event.is_press("b")
def leuchten():
    cyberpi.led.on(255, 0, 0)
    time.sleep(0.5)
    cyberpi.led.off()
`,
  },
  monitor: {
    title: 'Hindernisüberwachung',
    source: `import event, time, cyberpi, mbot2, mbuild

# Wähle das Szenario „Hindernis“.
fahrt_erlaubt = False

@event.start
def pruefen():
    global fahrt_erlaubt
    while True:
        fahrt_erlaubt = mbuild.ultrasonic2.get(1) > 15
        if fahrt_erlaubt:
            cyberpi.led.on(0, 255, 0)
        else:
            cyberpi.led.on(255, 0, 0)
        time.sleep(0.05)

@event.start
def fahren():
    while True:
        if fahrt_erlaubt:
            mbot2.forward(40)
        else:
            mbot2.EM_stop("all")
        time.sleep(0.05)
`,
  },
  ...displayExamples,
};
