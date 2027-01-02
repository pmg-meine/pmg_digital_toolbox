import cyberpi, time
d = cyberpi.display
d.show_label("Licht", 24, "center")
alt = d.get_bri()
print("Start", alt)
try:
    for wert in (100, 25, 50):
        d.set_bri(wert)
        print(wert, d.get_bri())
        time.sleep(1)
    d.off()
    time.sleep(1)
finally:
    d.on()
    d.set_bri(alt)
