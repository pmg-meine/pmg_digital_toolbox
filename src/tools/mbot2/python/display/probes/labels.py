import cyberpi, time
d = cyberpi.display
d.clear()
d.set_brush(255, 255, 0)
d.show_label("oben", 16, "top_mid", index=0)
d.set_brush(0, 255, 255)
d.show_label("Grüße!", 24, 10, 48, index=7)
time.sleep(1)
d.show_label("unten", 12, "bottom_right", index=0)
print("Nr. 0 ersetzt")
time.sleep(1)
d.clear_label(7)
print("Nr. 7 weg?")
