/* Doodle Party word lists. WORDS: things to draw in Guess the Doodle. IDEAS: starter sentences for Doodle Telephone. */
window.WORDS = (
  'apple,banana,guitar,house,ocean,spaceship,elephant,mountain,keyboard,penguin,astronaut,volcano,dragon,vampire,pirate,' +
  'telescope,microscope,tornado,pyramid,castle,knight,wizard,zombie,alien,robot,dinosaur,skeleton,ghost,pumpkin,snowman,' +
  'igloo,helicopter,submarine,motorcycle,bicycle,skateboard,roller coaster,ferris wheel,parachute,kite,balloon,fireworks,' +
  'diamond,treasure chest,map,compass,clock,camera,television,radio,telephone,computer,lighthouse,windmill,rainbow,' +
  'umbrella,sunglasses,backpack,toothbrush,ladder,hammer,scissors,candle,lamp,anchor,sword,shield,crown,ring,necklace,' +
  'cupcake,pizza,hamburger,hot dog,taco,sandwich,popcorn,ice cream,donut,cookie,watermelon,pineapple,strawberry,cherry,' +
  'carrot,broccoli,mushroom,corn,egg,cheese,bread,pancake,spaghetti,sushi,lemon,grapes,coconut,avocado,pretzel,' +
  'cat,dog,horse,cow,pig,sheep,chicken,duck,owl,eagle,parrot,flamingo,peacock,swan,bat,frog,turtle,snake,lizard,crocodile,' +
  'shark,whale,dolphin,octopus,jellyfish,crab,lobster,starfish,seahorse,snail,butterfly,bee,spider,ladybug,ant,mosquito,' +
  'giraffe,zebra,lion,tiger,bear,panda,koala,kangaroo,monkey,gorilla,camel,rhino,hippo,squirrel,rabbit,hedgehog,fox,wolf,' +
  'deer,mouse,unicorn,mermaid,ninja,cowboy,clown,chef,firefighter,doctor,teacher,detective,superhero,princess,king,' +
  'tree,cactus,flower,sunflower,rose,palm tree,leaf,forest,island,desert,waterfall,river,bridge,beach,cave,cloud,' +
  'lightning,snowflake,sun,moon,star,planet,comet,rocket,satellite,earth,fire,campfire,tent,sleeping bag,hammock,' +
  'car,bus,train,airplane,boat,sailboat,tractor,truck,ambulance,police car,taxi,scooter,wheelchair,traffic light,' +
  'stop sign,school,hospital,church,skyscraper,barn,museum,library,zoo,farm,playground,swing,slide,trampoline,' +
  'basketball,football,baseball,soccer,tennis,bowling,golf,hockey,boxing,karate,swimming,surfing,skiing,fishing,' +
  'chess,dice,puzzle,yo-yo,teddy bear,doll,drum,piano,violin,trumpet,microphone,headphones,guitar pick,saxophone,' +
  'book,pencil,eraser,ruler,paintbrush,crayon,backpack,glasses,hat,shoe,boot,sock,glove,scarf,jacket,dress,tie,' +
  'bed,chair,table,sofa,bathtub,toilet,shower,mirror,window,door,stairs,fence,mailbox,key,lock,bell,magnet,battery,' +
  'light bulb,plug,remote,fan,fridge,oven,toaster,blender,kettle,frying pan,fork,spoon,knife,plate,cup,bottle,jar,' +
  'basket,bucket,broom,vacuum,iron,washing machine,trash can,gift,candy cane,christmas tree,snow globe,easter egg,' +
  'witch,broomstick,cauldron,spider web,haunted house,tooth,brain,heart,eye,nose,ear,hand,foot,beard,mustache,' +
  'tattoo,muscle,yawn,sneeze,hiccup,dance,jump,sleep,run,swim,climb,cry,laugh,wink,hug,juggle,sing,cook,paint,' +
  'selfie,wifi,password,email,video game,joystick,laptop,smartphone,battery low,tornado warning,traffic jam,' +
  'birthday cake,wedding,graduation,vacation,picnic,sandcastle,treehouse,scarecrow,volcano eruption,shipwreck,' +
  'quicksand,black hole,time machine,flying carpet,magic wand,crystal ball,genie,yeti,bigfoot,loch ness monster'
).split(',').map(w => w.trim()).filter((w, i, a) => w && a.indexOf(w) === i);

window.IDEAS = [
  'A penguin opening a lemonade stand in the desert',
  'Grandma winning a skateboard contest',
  'A cat who is secretly the mayor',
  'Two snowmen arguing about global warming',
  'A shark at the dentist',
  'The moon eating a giant cookie',
  'A wizard who lost his wand in the couch',
  'A dog driving a bus full of cats',
  'An octopus juggling eight tacos',
  'A robot falling in love with a toaster',
  'A dinosaur trying to use a smartphone',
  'Aliens visiting a fast food drive-thru',
  'A very tired superhero doing laundry',
  'A banana slipping on a person',
  'A ghost who is afraid of the dark',
  'A pirate ship sailing through the clouds',
  'A giraffe stuck in a tiny car',
  'The world\'s tallest sandwich',
  'A chicken crossing the road on a unicycle',
  'A volcano that erupts spaghetti',
  'A knight fighting a giant vacuum cleaner',
  'A frog throwing a birthday party',
  'Mermaids playing beach volleyball',
  'A snail winning a race',
  'A vampire at the beach with sunscreen',
  'A bear stealing a picnic basket',
  'A teacher who is actually three kids in a coat',
  'A tree wearing sunglasses',
  'An astronaut mowing the lawn on Mars',
  'A pizza delivery to the bottom of the ocean',
  'A sheep counting people to fall asleep',
  'A cactus trying to give a hug',
  'A cow jumping over the moon, badly',
  'Bigfoot taking a selfie',
  'A haunted vending machine',
  'A ninja hiding behind a lamp post',
  'The last slice of pizza fighting for its life',
  'A hamster running a power plant',
  'A dragon with hiccups',
  'Someone stepping on a LEGO brick',
  'A cloud raining on only one person',
  'A unicorn stuck in traffic',
  'A goldfish planning an escape',
  'A pigeon stealing a whole croissant',
  'A clown car with a hundred clowns',
  'A spider knitting a sweater',
  'A sandcastle being attacked by crabs',
  'An elephant hiding from a mouse',
  'A monkey doing a math test',
  'Breakfast that comes to life',
  'A toilet that grants three wishes',
  'A rocket powered by soda',
  'A tiny king on a giant throne',
  'A family of ducks at the airport',
  'A haunted house that is really clean',
  'A raccoon with a credit card',
  'A whale stuck in a bathtub',
  'Zombies doing yoga',
  'A burger with too many layers',
  'A detective looking for his own glasses'
];
