import json, random
d = json.load(open('/home/claude/data/wordle.json'))
remove = set('''bigot moron idiot slave vomit debug inter unset pends thous fiver lorry pence datum circa menus cries dries flies fries spies tries
rarer nicer safer wider wiser taker suing tying undid owing being doing going using lying dying aging woken sigma roman bible vicar deity smith
could would which there their these those whose where while shall ought hence since until under other every among about above again along
infer incur libel parse query embed axiom cynic dogma creed ditto goody inane crass banal leach glean maize halve sadly badly oddly newly fully truly
colon comma cubic optic polar ratio issue usage usual imply index input delta alpha noisy fussy furry bogus mummy dummy whoop chuck eaten begun
drunk drank arose borne blown flown risen shown sworn swore slept dealt threw froze stole spoke broke chose drove wrote shone shook stood heard
known taken given grown drawn meant spent swept built burnt found bound'''.split())
extra = '''crane plush grape mango peach olive bagel salad pasta cocoa candy gravy syrup spice wheat berry melon cabin tower porch attic couch quilt broom stool
bloom petal daisy tulip cedar maple birch grove ridge crest brook creek marsh coral pearl jewel robin raven otter moose camel llama panda koala zebra
hippo rhino shark squid trout viper cobra goose stork finch heron lemur sloth bison puppy bunny chimp hyena gecko frost sleet windy misty foggy rainy
comet lunar flare blaze ember torch spark gleam glint prism pixel cello banjo tempo waltz tango salsa polka mural easel fable manor plaza motel diner
dwarf troll medal kayak canoe yacht ferry barge wagon sedan cargo scuba shore inlet cloak apron beret tiara topaz ivory ebony khaki beige mauve lilac
azure slate ochre dwell prowl roast braid knead whisk slurp munch chomp blush gloat boast twirl hover glide swirl whirl crumb flake toffee
fable lodge cabin quart pouch latch hinge plank nails crate barrel basil thyme chili curry fudge mocha latte crepe gumbo bread scone donut
igloo totem pagan oasis delta mesa vapor ozone joker queen ruler globe atlas pilot scout ranger tulip lotus fern moss ivy acorn pinecone
spoon ladle knife plate bowl mixer timer apron hiker camper tent'''.split()
guess = set(d['guesses'])
ans = [w for w in d['answers'] if w not in remove]
added = [w for w in dict.fromkeys(extra) if len(w)==5 and w in guess and w not in ans]
missing = [w for w in extra if len(w)==5 and w not in guess]
print('missing from dictionary:', missing)
ans += added
random.seed(77); random.shuffle(ans)
d['answers'] = ans
json.dump(d, open('/home/claude/data/wordle.json','w'))
print(len(ans), 'answers;', len(d['guesses']), 'guesses')
