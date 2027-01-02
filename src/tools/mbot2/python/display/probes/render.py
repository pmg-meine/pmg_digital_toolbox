import cyberpi, time
s = cyberpi.screen
s.disable_autorender()
try:
    s.fill(255, 0, 0)
    print("vor render")
    time.sleep(1)
    s.render()
    print("nach render")
    time.sleep(1)
finally:
    s.enable_autorender()
s.fill(0, 255, 0)
