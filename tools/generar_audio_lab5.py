# -*- coding: utf-8 -*-
"""Audios nuevos del laboratorio (edge-tts): enmienda de último momento, situación de emergencia hablada,
tarea doble hablada (recordar un código / cálculo mental) y sus preguntas finales. Salida: palas-lab/audio/lab5/"""
import asyncio, os, edge_tts
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "palas-lab", "audio", "lab5")
os.makedirs(OUT, exist_ok=True)
ATC = "en-US-ChristopherNeural"
ATC2 = "en-GB-RyanNeural"
CAB = "en-US-JennyNeural"  # voz de cabina / sistema para la tarea doble
JOBS = []
ENM = {
 "L01": "Aeromexico four five two, correction, maintain flight level two two zero, reduce speed two five zero knots.",
 "L02": "Volaris three one eight, correction, turn right heading one one zero, climb and maintain niner thousand feet.",
 "L03": "Viva eight one five, correction, contact Monterrey approach one two four point three.",
 "L04": "Aeromexico two zero seven, correction, squawk four five three one, QNH one zero one three.",
 "L06": "Aeromexico six one four, correction, runway two niner, hold short, do not line up.",
 "L08": "Aeromexico one one eight, correction, turn left heading three three zero, descend five thousand feet.",
 "L10": "Viva six zero two, correction, go around, climb five thousand feet.",
 "L11": "Aeromexico four five one, correction, hold short runway one one, give way to traffic on short final.",
 "L12": "Volaris seven seven seven, correction, go around, climb five thousand feet, turn right heading one five zero.",
}
for k, t in ENM.items():
    JOBS.append((t, ATC, f"{k}_enm.mp3"))
SIT = {
 "D01": "Engine fire on number two engine. You are at flight level one two zero. You want to return to Monterrey. One five six persons on board, two hours of fuel. Contact Monterrey Approach.",
 "D02": "A passenger is having a seizure. You want priority to land at Guadalajara, and an ambulance. Contact Guadalajara Approach.",
 "D03": "There is smoke in the passenger cabin. You need an immediate descent and vectors to the nearest airport. Contact Mexico Center.",
 "D04": "Rapid decompression at flight level three five zero. You start an emergency descent to one zero thousand feet. Contact Mexico Center.",
 "D05": "Your fuel is below final reserve. You need to land immediately. Contact Monterrey Approach.",
 "D06": "The nose gear will not extend. You want to hold and troubleshoot. Contact Monterrey Tower.",
}
for k, t in SIT.items():
    JOBS.append((t, CAB, f"{k}_sit.mp3"))
for i, s in enumerate(["four two seven one", "six six three five", "two one four zero", "five seven zero two", "three zero six six", "seven one five three"]):
    JOBS.append((f"Remember squawk code {s}. Say it after your readback.", CAB, f"dt_mem_{i}.mp3"))
ARIT = [("seven plus six", "thirteen"), ("nine plus eight", "seventeen"), ("fifteen minus seven", "eight"), ("six plus nine", "fifteen"), ("fourteen minus six", "eight"), ("eight plus five", "thirteen")]
for i, (q, a) in enumerate(ARIT):
    JOBS.append((f"Keep in mind: {q}. Say the result after your readback.", CAB, f"dt_arit_{i}.mp3"))
JOBS.append(("And the squawk code?", ATC2, "dt_preg_mem.mp3"))
JOBS.append(("And the result?", ATC2, "dt_preg_arit.mp3"))

async def main():
    sem = asyncio.Semaphore(4)
    async def one(t, v, f):
        async with sem:
            p = os.path.join(OUT, f)
            if os.path.exists(p) and os.path.getsize(p) > 1000: return
            await edge_tts.Communicate(t, v).save(p)
    await asyncio.gather(*[one(*j) for j in JOBS])
asyncio.run(main())
print(len(os.listdir(OUT)), "archivos")
