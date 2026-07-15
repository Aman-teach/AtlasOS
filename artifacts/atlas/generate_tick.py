import wave
import struct
import math

f = wave.open('assets/tick.wav', 'w')
f.setnchannels(1)
f.setsampwidth(2)
f.setframerate(44100)

data = b''
num_samples = int(44100 * 0.03)  # 30ms click

for i in range(num_samples):
    env = math.exp(-i / 100)
    # A sharp click: high frequency burst
    val = int(env * 32767 * math.sin(2 * math.pi * 1500 * (i / 44100.0)))
    data += struct.pack('<h', val)

f.writeframes(data)
f.close()
print("tick.wav generated")
