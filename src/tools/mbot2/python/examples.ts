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
};
