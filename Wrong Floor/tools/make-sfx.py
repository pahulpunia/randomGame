#!/usr/bin/env python3
"""Makes the game's sound files (src/sfx/*.mp3) from CC0 recordings. Needs ffmpeg and numpy.

    python3 "Wrong Floor/tools/make-sfx.py" <folder of originals> [name ...]

The originals are OpenGameArt packs (all CC0) from the zuujis-cc0 GitHub mirrors (github.com/zuujis-cc0/opengameart-*):
each file is named by its path in the mirror with "/" and " " turned into "_" (README.md, Credits, has the packs).
Every sound is cut, made mono, peak-normalised, faded and written as a 64 kbps MP3. Loops get their last `loop` seconds
crossfaded into their start, so they repeat without a click.
"""
import os, subprocess, sys, json
import numpy as np

SR = 44100
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/snd/raw'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'sfx')

OWL = 'sound-effects-pack_Owlish_Media_Sound_Effects_'
# name: (source file, start s, duration s (0 = to the end), options)
# options: peak (dBFS target, default -2), fi / fo (fade in / out s), loop (crossfade s), hp / lp (high- / low-pass Hz,
# 4th order, before the fades)
SFX = {
  # your footsteps: carpet (cloth), concrete (hard shoes), metal grating, puddles
  **{f'step_carpet_{i}': (f'footsteps-leather-cloth-armor_footsteps_footsteps_step_cloth{i}.ogg', 0, 0, {'peak': -4, 'fo': 0.04}) for i in range(1, 5)},
  **{f'step_concrete_{i}': (f'{OWL}Footsteps_hard-footstep{i}.wav', 0.06, 0.4, {'peak': -3, 'fo': 0.08}) for i in range(1, 5)},
  'step_metal_1': ('footsteps-leather-cloth-armor_footsteps_footsteps_step_metal.ogg', 0, 0, {'peak': -4, 'fo': 0.04}),
  **{f'step_metal_{i}': (f'footsteps-leather-cloth-armor_footsteps_footsteps_step_metal_({i}).ogg', 0, 0, {'peak': -4, 'fo': 0.04}) for i in range(2, 5)},
  'splash_1': ('water-splash-and-sand-footsteps_splash1_0.wav', 0, 0.7, {'peak': -4, 'fo': 0.25}),
  'splash_2': ('100-cc0-sfx_100-CC0-SFX_0_splash_01.ogg', 0, 0.45, {'peak': -4, 'fo': 0.15}),
  # a chalk mark on the floor
  'chalk_1': ('drawing-with-chalk_chalk_drawing_01.mp3', 0, 0, {'peak': -5, 'fo': 0.06}),
  'chalk_2': ('drawing-with-chalk_chalk_drawing_02.mp3', 0, 0, {'peak': -5, 'fo': 0.06}),
  # the Tenant: heavy steps, joints that crack, clicks, its voice
  'thud': ('jump-landing-sound_jumpland.wav', 0, 0, {'peak': -2, 'fo': 0.1}),
  'crack_1': ('deep-bone-crackbreak-sfx_deep_breaks_Deep_Break_1.wav', 0.04, 0.4, {'fo': 0.1}),
  'crack_2': ('deep-bone-crackbreak-sfx_deep_breaks_Deep_Break_3.wav', 0.14, 0.46, {'fo': 0.1}),
  'crack_3': ('deep-bone-crackbreak-sfx_deep_breaks_Deep_Break_5.wav', 0.06, 0.5, {'fo': 0.1}),
  'crack_4': ('fleshy-bone-breaksnap-sfx_wet_breaks_Wet_Break_2.wav', 0.04, 0.55, {'fo': 0.12}),
  'click_1': ('bones-rattle_bones_rattle_2.ogg', 0, 0, {'peak': -4}),
  'click_2': ('bones-rattle_bones_rattle_5.ogg', 0, 0, {'peak': -4}),
  # its voice: the screams when it sees you, a roar under them, the scream when it gets you; up close and not knowing
  # where you are, a snort; further off, moans; far away, now and then, a scream it copies (a woman's)
  **{f'scream_{i + 1}': ('evil-screech-1_evil_screech_1.ogg', a, b, {'fo': 0.2, 'fi': 0.01, 'hp': 120}) for i, (a, b) in enumerate([(0.38, 0.8), (1.9, 1.0), (3.82, 0.95), (5.6, 0.95)])},
  'scream_5': ('80-cc0-creature-sfx_80-CC0-creature-SFX_0_scream_01.ogg', 0, 0.85, {'fo': 0.2}),
  'scream_6': ('80-cc0-creature-sfx_80-CC0-creature-SFX_0_scream_02.ogg', 0, 0.85, {'fo': 0.2}),
  'roar': ('cc0-deep-monster-roar_monster_roar.wav', 0.1, 3.2, {'fo': 0.9, 'fi': 0.03}),
  'scare_scream': ('horror-scream1_scream_horror1_0.mp3', 0.6, 2.6, {'fo': 0.7, 'fi': 0.01, 'hp': 150}),
  **{f'mimic_{i + 1}': ('female-high-pitched-scream-sfx_screams_0.ogg', a, b, {'fo': 0.25, 'fi': 0.01, 'hp': 300}) for i, (a, b) in enumerate([(0.05, 1.2), (1.8, 0.95), (3.4, 1.0), (5.2, 0.8)])},
  'mimic_5': ('female-scream-1_female_scream_1.ogg', 0.6, 0.8, {'fo': 0.2, 'fi': 0.01, 'hp': 200}),
  'mimic_6': ('peacock-scream_peacockscream.flac', 0, 0.86, {'fo': 0.2, 'hp': 200}),
  'wail_1': ('zombie-moans_darsycho__zombie-moans_0.ogg', 0.3, 2.3, {'fo': 0.6, 'fi': 0.05}),
  'wail_2': ('zombie-moans_darsycho__zombie-moans_0.ogg', 3.6, 2.5, {'fo': 0.7, 'fi': 0.05}),
  'huff_1': ('80-cc0-creature-sfx_80-CC0-creature-SFX_0_breath.ogg', 0, 0.6, {'fo': 0.25}),
  'huff_2': ('80-cc0-creture-sfx-2_80-CC0-creature-sfx-2_breath_02.ogg', 0, 0, {'fo': 0.12}),
  # a loose fuse fizzing (looped)
  'fizz': ('electric-buzz_buzz_0.ogg', 0, 1.09, {'peak': -6, 'loop': 0.25}),
  # Floor −2's valves: a shut one leaks (a thin hiss, looped), each push on a wheel groans (a rusty hinge, in three
  # pieces), and one that's open sends water banging through the pipes
  'leak': ('compressed-gas-leak-sfx_compressed_gas_leak_0.ogg', 0.05, 1.9, {'peak': -6, 'loop': 0.4, 'hp': 1800, 'lp': 9000}),
  'valve_1': ('creaky-door-hinge-spooky_creaky_door_hinge.wav', 0.18, 1.0, {'peak': -2, 'fi': 0.03, 'fo': 0.18}),
  'valve_2': ('creaky-door-hinge-spooky_creaky_door_hinge.wav', 1.12, 1.0, {'peak': -2, 'fi': 0.05, 'fo': 0.18}),
  'valve_3': ('creaky-door-hinge-spooky_creaky_door_hinge.wav', 2.08, 1.02, {'peak': -2, 'fi': 0.05, 'fo': 0.2}),
  'pipe_rush': ('50-free-scifi-soundfx-192khz-64-bit-24576kbps-wav_50-Free-SciFi-SFX-blacklodgegames.com__50-Free-SciFi-SFX-blacklodgegames.com_blg_background_water_pipes_01.wav', 0, 0, {'peak': -2, 'fo': 0.45}),
  'growl_1': ('monster-snarls_monster-snarl-attack.ogg', 8.74, 0.95, {'fo': 0.2, 'fi': 0.02}),
  'growl_2': ('monster-snarls_monster-snarl-attack.ogg', 10.6, 1.2, {'fo': 0.25, 'fi': 0.02}),
  'growl_3': ('monster-snarls_monster-snarl-attack.ogg', 12.6, 1.3, {'fo': 0.25, 'fi': 0.02}),
  'growl_4': ('16-monster-growls_monster_-_starninjas_monster.8.ogg', 0.2, 1.1, {'fo': 0.2}),
  'snarl_long': ('monster-snarls_monster-snarls_0.ogg', 0.12, 3.3, {'fo': 0.4, 'fi': 0.05}),
  'moan_1': ('undead-moans_undead-moans_undead-1.ogg', 0.14, 2.15, {'fo': 0.4, 'fi': 0.05}),
  'moan_2': ('undead-moans_undead-moans_undead-3.ogg', 0.24, 1.7, {'fo': 0.4, 'fi': 0.05}),
  # scares, stings, tension
  'boom_1': ('dark-ambiences_dark_ambiences_dark_ambiences_ambience-2.wav', 0.08, 1.6, {'fo': 0.5}),
  'boom_2': ('dark-ambiences_dark_ambiences_dark_ambiences_ambience-4.wav', 0.03, 1.3, {'fo': 0.5}),
  'boom_3': ('dark-ambiences_dark_ambiences_dark_ambiences_ambience-1.wav', 0.2, 3.9, {'fo': 1.0}),
  'sting': ('dark-ambiences_dark_ambiences_dark_ambiences_ambience-5.wav', 0.05, 2.8, {'fo': 0.8}),
  'static': ('frequency-static-sound-effects_static1.wav', 3.0, 1.6, {'peak': -6, 'fi': 0.01, 'fo': 0.3}),
  'drone': ('horror-sfx_horror_sfx_horror_effect2.wav', 0.5, 9.5, {'peak': -6, 'loop': 1.5}),
  'drone_2': ('horror-sfx_horror_sfx_horror_effect1.wav', 1.0, 15.0, {'peak': -6, 'loop': 2.0}),
  # places
  'amb_aircon': ('general-household-sound-effects_airconditioner01.wav', 20, 9, {'peak': -8, 'loop': 1.5}),
  'amb_rumble': ('underwater-or-space-engine-rumble_deep_rumble.ogg', 20, 10, {'peak': -4, 'loop': 2.0}),
  'amb_wind': ('wind_wind_wind_Wind.ogg', 0.2, 6.2, {'peak': -6, 'loop': 1.5}),
  'amb_rain': ('rain-loopable_Rain_OGG_1.ogg', 1, 12, {'peak': -5, 'loop': 2.0}),
  'amb_tick': (f'{OWL}Ambience_loopable-ticking-clock.wav', 0.0, 4.0, {'peak': -8, 'loop': 0.05}),
  'drip_1': ('water-drops_water_drops.mp3', 4.5, 0.4, {'peak': -6, 'fo': 0.15}),
  'drip_2': ('water-drops_water_drops.mp3', 11.33, 0.3, {'peak': -6, 'fo': 0.1}),
  'creak_1': ('various-sound-effects_sounds_8_floor_creak1.wav', 0.05, 0.95, {'peak': -4, 'fo': 0.2}),
  'creak_2': ('50-rpg-sound-effects_RPGsounds_Kenney_OGG_creak1.ogg', 0.12, 0.45, {'peak': -4, 'fo': 0.1}),
  'creak_3': ('various-sound-effects_sounds_8_floor_creak3.wav', 1.76, 0.65, {'peak': -4, 'fo': 0.15}),
  'clang_1': ('various-sound-effects_sounds_8_clang_metal.wav', 0, 0, {'peak': -3, 'fo': 0.2}),
  'clang_2': ('100-cc0-metal-and-wood-sfx_100-CC0-wood-metal-SFX_metal_hit_02.ogg', 0, 0, {'peak': -3, 'fo': 0.2}),
  # what's left of someone's mind
  'whisper_1': ('creepy-incoherent-chanting_Creepychanting_chant14.wav', 0.12, 2.95, {'peak': -6, 'fo': 0.5, 'fi': 0.1}),
  'whisper_2': ('creepy-incoherent-chanting_Creepychanting_chant22.wav', 0.1, 2.25, {'peak': -6, 'fo': 0.5, 'fi': 0.1}),
  'whisper_3': ('creepy-incoherent-chanting_Creepychanting_chant5.wav', 0.02, 3.9, {'peak': -6, 'fo': 0.6, 'fi': 0.1}),
  'whisper_4': ('creepy-incoherent-chanting_Creepychanting_chant1.wav', 2.4, 3.4, {'peak': -6, 'fo': 0.6, 'fi': 0.1}),
  'whisper_5': ('voices-of-madness_sounds-of-madness-ogg_b1-menacing.ogg', 1.98, 1.95, {'peak': -6, 'fo': 0.4, 'fi': 0.05}),
  'whisper_6': ('voices-of-madness_sounds-of-madness-ogg_b2-large.ogg', 5.0, 0.98, {'peak': -6, 'fo': 0.3, 'fi': 0.05}),
  # things you use
  'fuse_take': ('100-cc0-metal-and-wood-sfx_100-CC0-wood-metal-SFX_keys_01.ogg', 0, 0.3, {'peak': -4, 'fo': 0.1}),
  'fuse_in': ('door-lock-sounds_DoorLockSounds_DoorLockSounds_DoorLock.ogg', 0, 0, {'peak': -3}),
  'power_on': ('electricity-game-sound-pack_powerup.wav', 0.05, 1.9, {'peak': -3, 'fo': 0.4}),
  'power_off': ('electricity-game-sound-pack_powerdown.wav', 0, 1.9, {'peak': -4, 'fo': 0.4}),
  'buzz': ('electricity-game-sound-pack_chargestart.wav', 0.04, 1.6, {'peak': -6, 'fo': 0.3, 'fi': 0.05}),
  'crackle': ('electricity-game-sound-pack_crackleelectricityloop.wav', 0, 0.5, {'peak': -6, 'fo': 0.1}),
  'bank': ('51-ui-sound-effects-buttons-switches-and-clicks_UI_SFX_Set_switch1.wav', 0, 0.25, {'peak': -6}),
  'light_on': ('light-switch-turn-on-and-off-sfx-0_lightswitch_1_light_switch_turn_on.mp3', 0, 0, {'peak': -6}),
  'light_off': ('light-switch-turn-on-and-off-sfx-0_lightswitch_1_light_switch_turn_off.mp3', 0, 0, {'peak': -6}),
  'paper': ('100-cc0-sfx_100-CC0-SFX_0_paper_01.ogg', 0, 0.45, {'peak': -4, 'fo': 0.1}),
  'drink': ('202-more-sound-effects_MoreSounds_Drink_Drink_03.wav', 0, 0, {'peak': -4, 'fo': 0.1}),
  'drink_2': ('202-more-sound-effects_MoreSounds_Drink_Drink_01.wav', 0.04, 0.5, {'peak': -4, 'fo': 0.1}),
  'deny': ('door-lock-sounds_DoorLockSounds_DoorLockSounds_LockedDoorHandleJiggle.ogg', 0, 0, {'peak': -3, 'fo': 0.1}),
  'door_open': ('door-lock-sounds_DoorLockSounds_DoorLockSounds_DoorOpen.ogg', 0, 0, {'peak': -3, 'fo': 0.1}),
  'door_unlock': ('door-lock-sounds_DoorLockSounds_DoorLockSounds_UnlockDoor.ogg', 0, 0, {'peak': -3}),
  'door_close': ('4-door-closes_door_close_-_starninjas_door.1.ogg', 0, 0, {'peak': -3, 'fo': 0.2}),
  'lift_ding': ('elevator-ding_elevatording_0.ogg', 0, 0, {'peak': -4, 'fo': 0.3}),
  'lift_door': ('elevatordoor_elevator_door.wav', 0, 3.5, {'peak': -4, 'fo': 0.3}),
  'lift_door_old': ('old-elevator-door_old_elevator_door.mp3', 0.4, 2.4, {'peak': -4, 'fo': 0.3}),
  'lift_start': ('dog-o-sfx_dog-o-sfx_Dog-O_SFX_elevator_start.flac', 0.28, 0.75, {'peak': -4, 'fo': 0.2}),
  'heart': ('heartbeat-sounds_heartbeat_slow_0.wav', 0, 0.72, {'peak': -3, 'fo': 0.1}),
  'breath_1': (f'{OWL}Human_scared-breathing.wav', 0.68, 4.4, {'peak': -5, 'fo': 0.4, 'fi': 0.05}),
  'breath_2': (f'{OWL}Human_breath-male.wav', 0.2, 2.4, {'peak': -5, 'fo': 0.3, 'fi': 0.05}),
  'gasp': (f'{OWL}Human_freakedbreath.wav', 0.2, 0.55, {'peak': -3, 'fo': 0.15}),
  'whoosh': ('18-random-video-game-sound-effects_sound_effects_sound_effects_whoosh.wav', 0, 0, {'peak': -3}),
  'fall_air': ('air-whoosh_whoosh2_0.wav', 0, 3.0, {'peak': -4, 'fo': 0.5, 'fi': 0.2}),
  'phone_buzz': (f'{OWL}Technology_Phone_vibrate.wav', 0.48, 1.3, {'peak': -6, 'fo': 0.1}),
  'typing': ('keyboard-soundpack-1-typing-and-single-keystrokes_unicae_games_keyboard_soundpack_1_0_Generated_Typing_generated-004_medium.wav', 0, 5.8, {'peak': -8, 'fo': 0.3}),
  'glitch_1': ('interface-sounds_kenney_interfaceSounds_Audio_glitch_002.ogg', 0, 0, {'peak': -6}),
  'glitch_2': ('interface-sounds_kenney_interfaceSounds_Audio_glitch_004.ogg', 0, 0, {'peak': -6}),
  'horn': ('car-sound-effects-pack-low-quality_car_sound_effects_pack_Car_Horn.ogg', 0, 0, {'peak': -3, 'fo': 0.05}),
}

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def make(name, spec):
    src, start, dur, o = spec
    x = load(os.path.join(SRC, src))
    a = int(start * SR); b = len(x) if not dur else min(len(x), a + int(dur * SR))
    y = x[a:b].astype(np.float64)
    y -= y.mean()                                            # no DC offset
    af = ','.join(f for f in [o.get('hp') and f"highpass=f={o['hp']},highpass=f={o['hp']}", o.get('lp') and f"lowpass=f={o['lp']},lowpass=f={o['lp']}"] if f)
    if af:
        p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f64le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f64le', '-'], input=y.tobytes(), capture_output=True, check=True)
        y = np.frombuffer(p.stdout, dtype=np.float64).copy()
    if o.get('loop'):
        n = int(o['loop'] * SR); n = min(n, len(y) // 3)
        t = np.linspace(0, 1, n)
        head, tail = y[:n], y[-n:]
        y = y[:-n].copy(); y[:n] = head * np.sqrt(t) + tail * np.sqrt(1 - t)   # equal-power crossfade of the tail into the head
    if o.get('fi'): n = int(o['fi'] * SR); y[:n] *= np.linspace(0, 1, n)
    if o.get('fo'): n = min(len(y), int(o['fo'] * SR)); y[-n:] *= np.linspace(1, 0, n) ** 2
    pk = np.abs(y).max() or 1
    y *= 10 ** (o.get('peak', -2) / 20) / pk
    out = os.path.join(OUT, name + '.mp3')
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', out], input=y.tobytes(), capture_output=True)
    if p.returncode: raise SystemExit(p.stderr.decode())
    return len(y) / SR, os.path.getsize(out)

os.makedirs(OUT, exist_ok=True)
total, meta = 0, {}
ONLY = sys.argv[2:]   # names to remake (default: all of them)
for name, spec in SFX.items():
    if ONLY and name not in ONLY: continue
    d, size = make(name, spec); total += size
    meta[name] = round(d, 3)
    print(f'{name:16s} {d:6.2f} s {size / 1024:6.1f} KB  <- {spec[0][:70]}')

print(f'{len(SFX)} sounds, {total / 1024:.0f} KB')
