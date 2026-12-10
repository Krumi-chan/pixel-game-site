// Eternal Realms v2: story content (data only). Boss names are tokens: {B:id}.
const STORY_DATA = {
  outposts: [
    { id: "g1", prov: "g", n: "Fernhollow", d: "A mill-camp by a waterwheel that stopped the night the gods died. Warm bread, warmer gossip." },
    { id: "g2", prov: "g", n: "Willowmere", d: "A shepherds' fold on the hill, where one lantern burns for every lost thing. There are a great many lanterns." },
    { id: "d1", prov: "d", n: "Dustwatch", d: "The last sweet well before the dunes. Caravans rest here and pretend they are not afraid of the sand." },
    { id: "d2", prov: "d", n: "Kher Oasis", d: "Tents pitched in the ruin of a gate the sun once melted into green glass. It faces north, toward nothing." },
    { id: "v1", prov: "v", n: "Emberwatch", d: "A miners' bunker cut into cooled lava. The walls are warm. The coffee is warmer, and somehow worse." },
    { id: "v2", prov: "v", n: "Slagworks", d: "A stone ward-post on the high slope, among the graves, where ash falls like slow grey snow." },
    { id: "s1", prov: "s", n: "Hearthpost", d: "A frost watchtower whose beacon points at the sky, not the road. It has never once gone out." },
    { id: "s2", prov: "s", n: "Last Light", d: "The last lodge below the peaks. At night the floor hums, and the dogs refuse to sleep." }
  ],

  npcs: [
    {
      id: "keeper", n: "Mother Vesna the Last Keeper", at: "aurelia", role: "story",
      look: { hair: "#8a8f99", out: "#2b2a33", ac: "#e8c66a" },
      lines: [
        "I keep the chapel for gods who do not answer. Someone must dust the silence.",
        "Four hearts broke. Sixteen hands caught the pieces. You will meet them all, I fear.",
        "The candles burn lower each year. Not because of the wax. Because of the world."
      ],
      talk: {
        m1: ["So you woke. Good. Tam said you would sleep through the end of the world, and he is rarely wrong.", "Sit. I will tell you why the sky is grey, and why I need someone with nothing left to lose."],
        m2: ["Osric guards the west bridge. Tell him I sent you, or he will ask you riddles until supper.", "Go west. The meadows are the gentlest province, and still they will try to kill you."],
        m3: ["Fernhollow lies west, past the first fields. The miller there has heard the wardens stirring.", "Walk carefully. Grief makes even the grass sharp."],
        m4: ["{B:boar} were set to guard the Green Hearth's grave. They are angry, not wicked.", "When the shard comes free, hold it. Do not be afraid of what you feel."],
        m5: ["{B:stag} carries the storms the Green Hearth once tamed. It has carried them alone for a thousand years.", "Free it of that weight. That is all a shard really is: a weight set down."],
        m6: ["The wardens carved their vow into stone before they forgot their own names. Find it. Read it.", "I need you to know what they swore. Then you will understand why I ask you to undo it."],
        m7: ["Willowmere is on the hill. Marrow lights a lantern for every lost thing. Count them, if you can bear to."],
        m8: ["{B:mushroom} rules beneath the roots. The Green Hearth's dreams rotted there and grew a crown.", "Be kind if you can. Be quick if you cannot."],
        m9: ["The last warden of the meadows waits: {B:meadow5}. I have only ever heard it spoken of in whispers.", "Four shards make one heart. Hold all four, and the meadows will breathe again. A little."],
        m10: ["You carry the Green Hearth now. Feel it, warm against your ribs? Good. Carry it south.", "Kesh, the Noon King, died in the Sunscar Dunes. Dustwatch is the last sweet water before them."],
        m11: ["{B:scarab} still rule a kingdom of two. Love outlasts gods, it seems. So does stubbornness."],
        m12: ["{B:sandworm} swallowed the Noon King's last sunset so no one would see it end. Make it give the sky back."],
        m13: ["The caravans tell of a boat that sailed down out of the night. A child's story. Read the tablet anyway."],
        m14: ["Glassgate. The sun struck the old gate so hard it turned to glass. They say that was the day Kesh fell."],
        m15: ["{B:dune9} waits in the deep dunes. The caravans pray in a hurry when they pass its sands."],
        m16: ["{B:pharaoh} sealed itself in with the Noon King's last shard. It believes it protects him still.", "Tell it, gently, that he is gone."],
        m17: ["Two hearts. You walk taller. East now, to Ashfall. Vulkhar the Anvil-Heart burned out there."],
        m18: ["{B:golem} was raised from the god's own slag. It does not tire. So you must not miss."],
        m19: ["{B:volcano13} keeps its shard where the heat bends the air and no one follows. You are not no one."],
        m20: ["The forge records speak of a metal that fell from the sky and would not melt. I would like to know why."],
        m21: ["Slagworks stands on the high slope. Cole buries those the mountain keeps. Help him if you can."],
        m22: ["{B:forge} still works the god's anvil. Every hammer stroke is a prayer to a dead smith."],
        m23: ["{B:dragon} is Vulkhar's last breath, given wings. End it, and the mountain can finally rest."],
        m24: ["Three hearts. One left. North to Frostpeak, where Nivelle, the White Quiet, lies under the snow.", "Dress warm. Grieve later."],
        m25: ["{B:yeti} has guarded the pass so long the snow grew into it. It forgot it was ever anything else."],
        m26: ["{B:wraith} is what the cold kept of a warden who would not leave. Lay it to rest."],
        m27: ["Last Light, below the peaks. Ysolde writes that the floor hums at night. I do not like it."],
        m28: ["A hatch under the snow, made of the metal that would not melt. Child, what did the gods bring with them?"],
        m29: ["{B:frost19} stands at the edge of the high ice with the White Quiet's third shard. One more after it."],
        m30: ["The last warden. Ilse says it is a key. A very large key. With a face. I have stopped asking questions.", "Whatever it is, it guards the last shard. And something else. Go."],
        m31: ["The sky is blue this morning. I wept, which is undignified for a keeper. Do not tell Fennick.", "Ilse is on the observatory roof. She says the stars have stopped moving. Go to her."],
        m32: ["Go north. Whatever waits under the mountain, you have earned the right to see it first."]
      }
    },
    {
      id: "stargazer", n: "Ilse the Star-Gazer", at: "aurelia", role: "story",
      look: { hair: "#3d3f5c", out: "#1e2236", ac: "#7fd4ff" },
      lines: [
        "One star went out tonight. I named it after my last telescope lens. Both are gone now.",
        "The stars are drifting north. Stars do not drift. Something up there is waiting.",
        "If you find metal that hums, bring it to me. Not for money. Mostly for science. A little for money."
      ],
      talk: {
        m1: ["You're the one the Keeper found on the north bridge? You look up when no one else does. So do I."],
        m2: ["West is the easy road. North is the interesting one. You'll get there. Everyone ends up looking north."],
        m3: ["Fernhollow's diggers once pulled a stone from the clay that stayed warm all winter. Ask the miller."],
        m4: ["When the shard came free, did it ring? One note, like a bell under water? Write it down if it does."],
        m5: ["{B:stag} draws lightning toward itself. Lightning loves metal. Interesting. Possibly unrelated."],
        m6: ["Read the vow, and look at the border. Some carvers drew stars along the edge. Count them for me."],
        m7: ["From Willowmere you can see the peaks on clear nights. A light blinks up there. Gods do not blink."],
        m8: ["Its spores glow in a constellation I have never charted. Please do not eat them to check."],
        m9: ["One heart nearly whole. My charts shifted a hair's width tonight, as if something turned in its sleep."],
        m10: ["The dune tribes have a word that means 'boat of the night'. They use it for a thing they swear once landed."],
        m11: ["Desert beetles roll their dung in the shapes of constellations. I respect the commitment."],
        m12: ["Sand-glass forms where heat strikes sand. Some of it out there is far too round. As if it fell from high up."],
        m13: ["You read it! A boat with ribs of white metal and a door with no handle. Tell me again. Slower."],
        m14: ["Glassgate faced north, toward no city at all. What did they build a gate to watch?"],
        m15: ["I have nothing to say about {B:dune9}. I study things that are very far away. That is close enough to bite."],
        m16: ["The ceiling of {B:pharaoh}'s tomb is painted with stars. In the wrong places. Or the right ones, for somewhere else."],
        m17: ["Vulkhar was a smith. Smiths keep records of metal. Find me a record of metal. I am begging. Quietly."],
        m18: ["If its cinders cool blue instead of black, that is not normal. Bring one. In a bucket. Not your hand."],
        m19: ["The mountain hums on the same note as your shards. I was a sceptic this morning. I'm a believer by lunch."],
        m20: ["Star-metal! It won't melt, won't rust, and hums when the world goes quiet. And the north is full of it."],
        m21: ["From Emberfall the peaks are close. The light up there blinks in threes. It is counting. I'm almost sure."],
        m22: ["Don't ask {B:forge} anything. Just win. Then search the scrap by the anvil for anything that hums."],
        m23: ["Three hearts. Three times the stars have shifted. Next time, I think, something will open."],
        m24: ["Hearthpost! Their beacon faces up, not out. Whoever built it was signalling the sky. Or answering it."],
        m25: ["The cave behind {B:yeti} goes deeper than a cave should. Put your ear to the back wall. It hums."],
        m26: ["Why is anything under that lake warm? Ice should not sweat. Find out, and also do not die."],
        m27: ["You feel it? That humming is not the mountain. Mountains do not hum in tune."],
        m28: ["A hatch. A HATCH. No handle. Only a keyhole the size of a door. Oh. Oh, I see."],
        m29: ["I have packed a bag. I have not been invited. I am coming anyway. In spirit. My knees stay here."],
        m30: ["The key guards the door. Perhaps the key IS the door. Perhaps the key is also a joke. Go and find out."],
        m31: ["You came! The north star has not moved in three nights. It's waiting. Come see what {B:keys} was guarding."],
        m32: ["Under Frostpeak. Go! I'll catch up. My curiosity is young. My knees are not."]
      }
    },
    {
      id: "warden", n: "Osric the Gate Warden", at: "aurelia", role: "story",
      look: { hair: "#5a5550", out: "#33383d", ac: "#c9a24a" },
      lines: [
        "Four gates. One of me. I take turns being disappointed at each.",
        "The bridges used to be crowded. Now I count the travellers. Yesterday it was two. One was a goose.",
        "The water round the walls keeps the dark out. Mostly. Keep your boots dry."
      ],
      talk: {
        m2: ["The Keeper sent you? Then the west gate is open. It's always open. I just like being asked.", "Whisperleaf is that way. Come back with all your fingers. I count those too."],
        m3: ["Still here? The meadows won't walk to you. Well. Some of them will. Those are the dangerous ones."],
        m10: ["South bridge. Sand in the wind already. Take water. Then take more water than that."],
        m17: ["East bridge. The moat steams on that side. The ducks love it. Ducks have no sense."],
        m24: ["North bridge. I won't lie: nobody I've waved off north has waved back. Be the first."],
        m31: ["The sky is blue. Forty years on this bridge and I'd forgotten. Thank you, traveller."]
      }
    },
    {
      id: "innkeeper", n: "Old Tam", at: "aurelia", role: "shop",
      look: { hair: "#a8a39a", out: "#4a3b30", ac: "#f0a050" },
      lines: [
        "A bed, a bowl and the fire. That's all an inn is. The rest is gossip.",
        "I've kept this inn through three plagues and a thousand grey winters. Rent is still due on Tuesdays.",
        "Sleep here and you'll wake rested. Sleep in the square and you'll wake robbed."
      ],
      talk: {
        m1: ["The Keeper's at the chapel by the fountain. She's waited a long time for someone like you. Don't make it longer."],
        m10: ["Two hearts to go after this one, they say. Your room's kept. I won't let it to anyone. Except for coin."],
        m24: ["North? Take a blanket from the cupboard. No, the other one. That one's for guests who pay."],
        m31: ["Drinks on the house tonight! One drink. A small one. The house isn't made of gold."]
      }
    },
    {
      id: "merchant", n: "Mira the Merchant", at: "aurelia", role: "shop",
      look: { hair: "#6e4a5a", out: "#3a2f3f", ac: "#ff6fa0" },
      lines: [
        "Potions! Fresh-ish! Each one blessed by me, personally, just now.",
        "End-of-the-world prices, friend. The world is ending, so the prices are... ending-adjacent.",
        "Health keeps you alive. Mana keeps you clever. My prices keep me in business."
      ],
      talk: {
        m2: ["First time out? Take three potions. Take five. I'll throw in a discount of nothing at all."],
        m10: ["The dunes! Thirsty work. Potions are wet. I'm just saying."],
        m31: ["They say the sky's bluer. Bad for business. Nobody buys potions when they're hopeful."]
      }
    },
    {
      id: "blacksmith", n: "Borin the Blacksmith", at: "aurelia", role: "shop",
      look: { hair: "#3b2e26", out: "#2f2f33", ac: "#ff8a3a" },
      lines: [
        "Steel holds when faith doesn't. Bring me ore and I'll make you something that holds.",
        "My grandfather forged for the gods. My father forged for the city. I fix wobbly pans. Times change.",
        "Gear is your strength out there. Don't skimp. And don't buy a sword from Mira. She can't tell the ends apart."
      ],
      talk: {
        m2: ["Off west? Bring me wild leather from the meadows and I'll wrap your grip so it never slips."],
        m17: ["Ashfall! My family's first anvil came from there. Good ash-ore is worth more than gold."],
        m20: ["Metal that won't melt? Nonsense. Bring me a piece. Just so I can prove it's nonsense."],
        m24: ["Frost-ore rings when you strike it, like a bell in the cold. Bring some back. I've a thing to try."]
      }
    },
    {
      id: "mystic", n: "Seren the Mystic", at: "aurelia", role: "shop",
      look: { hair: "#2e2a40", out: "#251f33", ac: "#b48cff" },
      lines: [
        "Shards hum in my sleep. Bring me what you find and I will trade fairly. Mostly fairly.",
        "I read fortunes in ash. Yours says: 'road', 'danger', and something shaped like a key.",
        "Exchange is a kind of magic. You give a little, you get a little. The gods called it trade too."
      ],
      talk: {
        m4: ["You hold a shard. I can hear it from here. Don't let anyone buy it from you. Not even me."],
        m30: ["The ash in my bowl keeps settling into a key. Yesterday it winked at me. I've closed early."]
      }
    },
    {
      id: "quest", n: "Quest Master Bram", at: "aurelia", role: "side",
      look: { hair: "#4d4036", out: "#38322b", ac: "#d6b25c" },
      lines: [
        "Bounties on the board, coin in my pocket. One becomes the other if you're quick.",
        "The board sat empty for years. Now the wardens are waking and everyone wants something dead.",
        "Read it, take it, finish it. And don't haggle over the reward. I hate haggling."
      ],
      talk: {
        m3: ["Heading west? The board has work out there. Nothing pays like being useful."],
        m10: ["Dunes, is it? There's a bounty on {B:sandworm} that's been gathering dust since my father's day."]
      }
    },
    {
      id: "sage", n: "Sage Elowen", at: "aurelia", role: "side",
      look: { hair: "#c9c4b8", out: "#2d3640", ac: "#8fe3c2" },
      lines: [
        "The tablets remember what we forgot. Read them. Tell me what they say.",
        "Sixteen wardens, four gods, one city left warm. The arithmetic of grief is very simple.",
        "I copy every tablet by hand. My handwriting has declined in step with the world."
      ],
      talk: {
        m6: ["The Wardens' Vow. Read it slowly. Every vow is also a confession."],
        m13: ["A boat that sailed down out of the night? I filed that under children's tales. Perhaps I filed it wrong."],
        m20: ["A god who laughed at a lump of metal. Odd thing to write in a forge ledger. Unless it mattered."],
        m28: ["A star chart on star-metal, pointing at Frostpeak. I have been wrong about so many things. How lovely."]
      }
    },
    {
      id: "child", n: "Little Wren", at: "aurelia", role: "side",
      look: { hair: "#7a5a3a", out: "#4a4a5a", ac: "#ffd36b" },
      lines: [
        "Are you a hero? You've got the face for it. A bit tired. Heroes always look tired.",
        "Mum says the sky used to be blue. I think she's making it up. Blue is a flower colour.",
        "The cat won't talk to me. It talks to everyone but me. Can you ask it why?"
      ],
      talk: {
        m9: ["Did you really beat a warden? Show me the shard! ...Ow. It's warm. Like holding a sleepy bird."],
        m31: ["THE SKY IS BLUE. Mum wasn't making it up! I owe her an apology. Don't tell her I said so."]
      }
    },
    {
      id: "cat", n: "Duchess the Cat", at: "aurelia", role: "flavour",
      look: { hair: "#2a2a2e", out: "#3a3a40", ac: "#c8f060" },
      lines: [
        "The cat looks at your boots. Then at your face. It is not impressed by either.",
        "Mrrp. (The cat seems to say: 'You walked past three fish on the way here. Explain yourself.')",
        "The cat yawns. It has seen many heroes. You rank, at best, ninth."
      ],
      talk: {
        m30: ["The cat stares north, very still. For once it does not judge you. It looks worried."],
        m31: ["The cat allows you to pet it exactly once. This is the highest honour in Aurelia."]
      }
    },
    {
      id: "hunter", n: "Old Hask the Retired Hunter", at: "aurelia", role: "side",
      look: { hair: "#9a958c", out: "#3d4033", ac: "#e06a4a" },
      lines: [
        "Hunted every beast from here to the snows. Now my knees hunt me.",
        "Frost wolves never howl. That's how you know they're close. The silence is the howl.",
        "Saw a light blinking in the peaks once, forty winters back. Told no one. Who believes an old drunk?"
      ],
      talk: {
        m24: ["Frostpeak. Wear two of everything. And if you see that light blinking, don't follow it at night."],
        m25: ["{B:yeti}? Tracked it once. It tracked me back, better. I've still got the scar. Want to see? No? Fine."]
      }
    },
    {
      id: "crier", n: "Fennick the Town Crier", at: "aurelia", role: "flavour",
      look: { hair: "#5c4a3a", out: "#3a2e3a", ac: "#ffb347" },
      lines: [
        "Hear ye! News today: none. Weather: grey. Gods: still dead. Bread: up two copper.",
        "Hear ye! A goose crossed the west bridge yesterday. The Gate Warden has filed a report.",
        "Hear ye! ...I just like saying it. Nobody stops to listen anymore."
      ],
      talk: {
        m5: ["Hear ye! A traveller has bested {B:boar}! The meadows grow greener! Bread: still up two copper."],
        m10: ["Hear ye! Someone in the meadows saw a butterfly! A coloured one! Bread: down one copper!"],
        m17: ["Hear ye! It rained at Dustwatch! For four whole minutes! Children danced!"],
        m24: ["Hear ye! The volcano sleeps, and Borin has stopped complaining about ore prices! Only one of those is true."],
        m31: ["HEAR YE! THE SKY IS BLUE! ...Sorry. I've waited my whole life for real news."]
      }
    },
    {
      id: "miller", n: "Hollin the Miller", at: "g1", role: "shop",
      look: { hair: "#6b5a45", out: "#3c4236", ac: "#9fd36a" },
      lines: [
        "Bread, a fire, a little shop and a waystone out back. Rest. The meadows will still be grey tomorrow.",
        "The wheel hasn't turned in a thousand years. I oil it every morning. Someone has to believe.",
        "If you see my good bucket out there, the boars have it. They don't even use it."
      ],
      talk: {
        m4: ["{B:boar} root on the old grave-mounds east of the mill. Mind the tusks. And the other tusks."],
        m5: ["{B:stag} drives the storms across the north field. You'll know it by thunder that comes before the lightning."],
        m6: ["There's an old tablet in the stag's meadow. Grandad said the wardens carved it. He also said he fought a bear."]
      }
    },
    {
      id: "lamplighter", n: "Marrow the Lamplighter", at: "g2", role: "shop",
      look: { hair: "#4a4a44", out: "#2f3530", ac: "#ffcf6b" },
      lines: [
        "One lantern for every lost thing. I light them at dusk and they never go out. Lost things are like that.",
        "Hill air, warm soup, a waystone that hums. Stay a while. The lanterns don't mind company.",
        "Someone asked if I'd lit a lantern for the gods. I said I'd need a bigger hill."
      ],
      talk: {
        m7: ["You're the shard-bearer? The lanterns flickered when you came up the path. They haven't in years."],
        m8: ["{B:mushroom} holds court in the hollow below. Its spores glow at night. Pretty, if you don't breathe."],
        m9: ["Past the hollow waits {B:meadow5}. The shepherds won't go near. I've lit a lantern for you. Just in case."]
      }
    },
    {
      id: "caravan", n: "Qadira the Caravan Master", at: "d1", role: "shop",
      look: { hair: "#2e2620", out: "#6b5338", ac: "#ffb84d" },
      lines: [
        "Water, shade, a waystone, goods from four roads. Not cheap. Nothing is cheap at the last well.",
        "Caravans used to come in hundreds. Now they come in threes. We still sing the arrival song. Quieter.",
        "Sand remembers footprints for a day. The wind remembers them forever. Mind where you step."
      ],
      talk: {
        m11: ["{B:scarab} rule the dunes to the south-west. Two thrones. Never fight one without watching the other."],
        m12: ["{B:sandworm} sleeps under the deep sand. When the dune slides toward you, run sideways. Not back. Sideways."],
        m13: ["There's a tablet near the worm's dunes. Our grandmothers sang it as a lullaby. The boat of the night."]
      }
    },
    {
      id: "pell", n: "Pell the Sleepy Guard", at: "d1", role: "flavour",
      look: { hair: "#5a4632", out: "#4b4a3a", ac: "#e8d27a" },
      lines: [
        "Zzz... huh? Halt! Who goes... oh, you. Carry on. I was resting my eyes. Vigilantly.",
        "Nothing gets past me. Mostly because nothing comes this way. Also, I'm asleep.",
        "The heat makes me drowsy. So does the cold. So does standing. It's a condition."
      ],
      talk: {
        m14: ["Glassgate's south. Saw a light there last night. Or dreamed it. Either way, report filed. In my head."]
      }
    },
    {
      id: "glassdiver", n: "Tobin the Glass-Diver", at: "d2", role: "shop",
      look: { hair: "#3a3a30", out: "#2f4a40", ac: "#6bffc8" },
      lines: [
        "I dive the glass dunes for things the sun melted. Mostly bottles. Once a crown. Once a very surprised lizard.",
        "Tents, a waystone, salve for sunburn. Welcome to Glassgate. Don't touch the green walls at noon.",
        "The gate faces north. Always has. My father said it was built to watch for something coming home."
      ],
      talk: {
        m14: ["Shard-bearer. The glass rang like a bell when you arrived. It does that for gods. And you, apparently."],
        m15: ["{B:dune9} keeps to the deep dunes past the gate. The glass hums wrong near its sands."],
        m16: ["{B:pharaoh}'s tomb was sealed from the inside. Whatever's in there locked the door itself. Think on that."]
      }
    },
    {
      id: "forewoman", n: "Brakka the Forewoman", at: "v1", role: "shop",
      look: { hair: "#2a2220", out: "#3e3430", ac: "#ff5a2a" },
      lines: [
        "Emberwatch. Heal, buy, sleep, leave. Any order you like. Just shut the door.",
        "We dig ash-ore. Best metal in the realm. The mountain charges us in burns.",
        "Coffee's on. It's terrible. Have some anyway. It builds character."
      ],
      talk: {
        m18: ["{B:golem} walks the lava field below us. Its fists crack stone. Try not to be stone."],
        m19: ["{B:volcano13} keeps where the heat bends the air. My best digger went near. Came back without eyebrows or words."],
        m20: ["Old forge ledgers are scratched into the walls past the lava field. Odd things in them. Metal that wouldn't melt."]
      }
    },
    {
      id: "cole", n: "Cole the Ash-Tender", at: "v2", role: "shop",
      look: { hair: "#6a6660", out: "#2e2c2c", ac: "#ff9a5a" },
      lines: [
        "I bury the ones the mountain keeps. Ash falls on every grave the same. It's the only fair thing left.",
        "Slagworks. Stew, a waystone, a bed. Mind the grave-markers. They aren't furniture.",
        "The ash comes down slow, like grey snow. On quiet nights you can hear it land."
      ],
      talk: {
        m21: ["The ash stopped falling as you came up the slope. First time in years. You carry something heavy, friend."],
        m22: ["{B:forge} works the god's anvil in the hall above. Every strike rattles my cups. I've stopped buying cups."],
        m23: ["{B:dragon} nests in the crater. When it's gone, the mountain will sleep. I'll miss the noise. Strange, isn't it."]
      }
    },
    {
      id: "captain", n: "Captain Rhosyn of the Watch", at: "s1", role: "shop",
      look: { hair: "#c8ccd4", out: "#2a3442", ac: "#9ad8ff" },
      lines: [
        "Hearthpost stands. Heal, warm your hands, buy what you need. The beacon never goes out on my watch.",
        "Halt! ...Sorry. Habit. Come in.",
        "The beacon points at the sky, not the road. Whoever built this tower wasn't waiting for travellers."
      ],
      talk: {
        m25: ["{B:yeti} holds the pass to the east. It throws boulders. Accurately. Rudely."],
        m26: ["{B:wraith} haunts the frozen lake north of here. My guards won't patrol it. Neither will I, honestly."],
        m27: ["Last Light is higher up. Ysolde runs it. She says the floor hums. She's bet the cook it's ghosts."]
      }
    },
    {
      id: "lodge", n: "Ysolde the Lodgekeeper", at: "s2", role: "shop",
      look: { hair: "#e0ddd5", out: "#3a3038", ac: "#c0a0ff" },
      lines: [
        "Last Light. Hot broth, a waystone, a bed by the fire. The humming is free.",
        "The dogs won't sleep. The floor hums. The broth is good, though. Focus on the broth.",
        "My grandmother said the gods left something under the mountain. She also said cats can vote."
      ],
      talk: {
        m28: ["There's an old chart scratched on a plate in the cellar. It's metal. It hums. I don't go in the cellar now."],
        m29: ["{B:frost19} stands on the high ice. The humming goes quiet near it, like something holding its breath."],
        m30: ["Up the last path is a cave the snow can't fill. The trappers call what lives there {B:keys}. Then they stop laughing."]
      }
    }
  ],

  main: [
    { id: "m1", act: 0, title: "Ash at Dawn", obj: "Find the Keeper at the chapel by the fountain",
      log: "You woke in Old Tam's inn with no memory of arriving. The Keeper of the dead gods' chapel found you on the north bridge, and she has asked for you.",
      target: { npc: "keeper" }, done: { talk: "keeper" }, start: "c_wake", end: "c_shards", reward: { gold: 50, xp: 50 } },
    { id: "m2", act: 0, title: "The Western Bridge", obj: "Speak to Osric at the west gate",
      log: "The Keeper asked you to take back the sixteen shards of four dead gods. Your road begins west, across the bridge Osric guards.",
      target: { npc: "warden" }, done: { talk: "warden" }, reward: { gold: 50, xp: 60 } },

    { id: "m3", act: 1, title: "Fernhollow", obj: "Travel west to Fernhollow",
      log: "Whisperleaf Meadows, where the Green Hearth was buried. The miller at Fernhollow has heard the wardens stirring.",
      target: { place: "g1" }, done: { reach: "g1" }, end: "c_meadows", reward: { gold: 60, xp: 80 } },
    { id: "m4", act: 1, title: "Tusks on the Grave-Mounds", obj: "Defeat {B:boar}",
      log: "{B:boar} root on the grave-mounds east of the mill. They were the first wardens set over the Green Hearth. Free their shard.",
      target: { boss: "boar" }, done: { kill: "boar" }, end: "c_first_shard", reward: { gold: 80, xp: 120 } },
    { id: "m5", act: 1, title: "The Warden of Storms", obj: "Defeat {B:stag}",
      log: "{B:stag} has carried the Green Hearth's storms alone for a thousand years. Set that weight down for it.",
      target: { boss: "stag" }, done: { kill: "stag" }, reward: { gold: 90, xp: 160 } },
    { id: "m6", act: 1, title: "The Wardens' Vow", obj: "Read the Wardens' Vow in the storm meadow",
      log: "The wardens carved a vow into stone before they forgot their names. The Keeper wants you to know what they swore.",
      target: { lore: "l_g_vow" }, done: { read: "l_g_vow" }, reward: { gold: 80, xp: 150 } },
    { id: "m7", act: 1, title: "Willowmere", obj: "Climb to Willowmere on the western hill",
      log: "A shepherds' fold where a lantern burns for every lost thing. The last two meadow wardens wait below it.",
      target: { place: "g2" }, done: { reach: "g2" }, reward: { gold: 90, xp: 180 } },
    { id: "m8", act: 1, title: "Court of Spores", obj: "Defeat {B:mushroom}",
      log: "The Green Hearth's dreams rotted under the roots and grew a crown. {B:mushroom} holds court in the hollow.",
      target: { boss: "mushroom" }, done: { kill: "mushroom" }, reward: { gold: 110, xp: 240 } },
    { id: "m9", act: 1, title: "The Last Green Warden", obj: "Defeat {B:meadow5}",
      log: "One warden of the meadows remains. Take its shard, and the Green Hearth will be whole in you.",
      target: { boss: "meadow5" }, done: { kill: "meadow5" }, reward: { gold: 150, xp: 300 } },

    { id: "m10", act: 2, title: "The Last Sweet Well", obj: "Go south to Dustwatch",
      log: "Kesh, the Noon King, died in the Sunscar Dunes, and noon never quite ended there. Dustwatch is the last sweet water before the sand.",
      target: { place: "d1" }, done: { reach: "d1" }, end: "c_dunes", reward: { gold: 150, xp: 350 } },
    { id: "m11", act: 2, title: "Two Thrones", obj: "Defeat {B:scarab}",
      log: "{B:scarab} still rule a kingdom of two in the south-west dunes. Never watch one throne without the other.",
      target: { boss: "scarab" }, done: { kill: "scarab" }, reward: { gold: 170, xp: 420 } },
    { id: "m12", act: 2, title: "The Swallowed Sunset", obj: "Defeat {B:sandworm}",
      log: "{B:sandworm} swallowed the Noon King's last sunset so no one would see it end. Make it give the sky back.",
      target: { boss: "sandworm" }, done: { kill: "sandworm" }, reward: { gold: 190, xp: 500 } },
    { id: "m13", act: 2, title: "The Boat of the Night", obj: "Read the old tablet in the worm's dunes",
      log: "The caravans sing of a boat that sailed down out of the night. Ilse the Star-Gazer would very much like you to read the tablet.",
      target: { lore: "l_d_sky" }, done: { read: "l_d_sky" }, reward: { gold: 170, xp: 450 } },
    { id: "m14", act: 2, title: "Glassgate", obj: "Reach Kher Oasis",
      log: "The sun struck an old gate so hard it turned to green glass. The gate faces north, toward no city at all.",
      target: { place: "d2" }, done: { reach: "d2" }, reward: { gold: 190, xp: 520 } },
    { id: "m15", act: 2, title: "Deep Dunes", obj: "Defeat {B:dune9}",
      log: "{B:dune9} waits in the deep dunes past the gate. The glass hums wrong near its sands.",
      target: { boss: "dune9" }, done: { kill: "dune9" }, reward: { gold: 220, xp: 650 } },
    { id: "m16", act: 2, title: "The Sealed Tomb", obj: "Defeat {B:pharaoh}",
      log: "{B:pharaoh} sealed itself in with the Noon King's last shard, still guarding a god who is gone. Tell it, gently.",
      target: { boss: "pharaoh" }, done: { kill: "pharaoh" }, reward: { gold: 260, xp: 800 } },

    { id: "m17", act: 3, title: "Under the Ash", obj: "Go east to Emberwatch",
      log: "Vulkhar the Anvil-Heart burned out in Ashfall Volcano. His forge still glows with no one to work it.",
      target: { place: "v1" }, done: { reach: "v1" }, end: "c_volcano", reward: { gold: 260, xp: 850 } },
    { id: "m18", act: 3, title: "A Thousand Steps", obj: "Defeat {B:golem}",
      log: "{B:golem} was raised from the god's own slag. It walks the lava field and counts its steps to a thousand, again and again.",
      target: { boss: "golem" }, done: { kill: "golem" }, reward: { gold: 290, xp: 1000 } },
    { id: "m19", act: 3, title: "Where the Air Bends", obj: "Defeat {B:volcano13}",
      log: "{B:volcano13} keeps its shard where the heat bends the air and no one follows.",
      target: { boss: "volcano13" }, done: { kill: "volcano13" }, reward: { gold: 320, xp: 1150 } },
    { id: "m20", act: 3, title: "Forge Ledger, Page Nine", obj: "Read the forge ledger scratched in the rock",
      log: "Brakka says the old forge ledgers mention a metal that would not melt. The Keeper, the Sage and Ilse all want to know why.",
      target: { lore: "l_v_starmetal" }, done: { read: "l_v_starmetal" }, reward: { gold: 300, xp: 1100 } },
    { id: "m21", act: 3, title: "Emberfall", obj: "Climb to Slagworks",
      log: "On the high slope, Cole buries those the mountain keeps. Above him, the dead god's anvil still rings.",
      target: { place: "v2" }, done: { reach: "v2" }, reward: { gold: 320, xp: 1200 } },
    { id: "m22", act: 3, title: "The Dead God's Anvil", obj: "Defeat {B:forge}",
      log: "{B:forge} still works Vulkhar's anvil. Every hammer stroke is a prayer to a smith who cannot hear it.",
      target: { boss: "forge" }, done: { kill: "forge" }, reward: { gold: 360, xp: 1400 } },
    { id: "m23", act: 3, title: "Last Breath of the Mountain", obj: "Defeat {B:dragon}",
      log: "{B:dragon} is Vulkhar's last breath, given wings. End it, and the mountain can finally rest.",
      target: { boss: "dragon" }, done: { kill: "dragon" }, reward: { gold: 400, xp: 1600 } },

    { id: "m24", act: 4, title: "The Beacon That Looks Up", obj: "Go north to Hearthpost",
      log: "Nivelle, the White Quiet, lies under the snows of Frostpeak. The watchtower's beacon has burned for longer than Aurelia has had a name.",
      target: { place: "s1" }, done: { reach: "s1" }, end: "c_frost", reward: { gold: 400, xp: 1700 } },
    { id: "m25", act: 4, title: "The Pass", obj: "Defeat {B:yeti}",
      log: "{B:yeti} has held the eastern pass so long the snow grew into it. Behind its cave, the rock hums.",
      target: { boss: "yeti" }, done: { kill: "yeti" }, reward: { gold: 430, xp: 1850 } },
    { id: "m26", act: 4, title: "The Frozen Lake", obj: "Defeat {B:wraith}",
      log: "{B:wraith} is what the cold kept of a warden who would not leave. Lay it to rest.",
      target: { boss: "wraith" }, done: { kill: "wraith" }, reward: { gold: 460, xp: 2000 } },
    { id: "m27", act: 4, title: "The Humming Floor", obj: "Reach Last Light below the peaks",
      log: "Ysolde writes that the lodge floor hums at night. The note sounds a lot like your shards.",
      target: { place: "s2" }, done: { reach: "s2" }, end: "c_hum", reward: { gold: 440, xp: 1950 } },
    { id: "m28", act: 4, title: "A Chart in the Cellar", obj: "Read the star chart in the lodge cellar",
      log: "An old plate of humming metal lies in Ysolde's cellar, scratched with stars. Nobody goes down there any more.",
      target: { lore: "l_s_hatch" }, done: { read: "l_s_hatch" }, reward: { gold: 460, xp: 2050 } },
    { id: "m29", act: 4, title: "The High Ice", obj: "Defeat {B:frost19}",
      log: "{B:frost19} stands at the edge of the high ice with the White Quiet's third shard. The humming falls silent near it.",
      target: { boss: "frost19" }, done: { kill: "frost19" }, reward: { gold: 500, xp: 2300 } },
    { id: "m30", act: 4, title: "The Key That Waited", obj: "Defeat {B:keys}",
      log: "The last warden lives in a cave the snow cannot fill. It is, by every account, a key. It guards the last shard, and a door.",
      target: { boss: "keys" }, done: { kill: "keys" }, end: "c_keys_fall", reward: { gold: 550, xp: 2600 } },

    { id: "m31", act: 5, title: "Blue Sky", obj: "Meet Ilse on the observatory roof",
      log: "All sixteen shards are yours, and the sky over Aurelia is blue for the first time in living memory. Ilse says the stars have stopped moving.",
      target: { npc: "stargazer" }, done: { talk: "stargazer" }, start: "c_dawn", reward: { gold: 580, xp: 2800 } },
    { id: "m32", act: 5, title: "What the Key Guarded", obj: "Find what lies beneath Frostpeak",
      log: "Under the snow behind the cave of {B:keys}, something of white metal hums in tune with the shards. Go and see it.",
      target: { place: "ship" }, done: { reach: "ship" }, end: "c_ship", reward: { gold: 600, xp: 3000 } }
  ],

  side: [
    { id: "s_millrace", giver: "miller", title: "Slimes in the Millrace", obj: "Clear 8 slimes from the meadows",
      log: "Slimes have clogged Hollin's millrace. The wheel doesn't turn anyway, but it's the principle.",
      need: { kill: "slime", n: 8, prov: "g" }, after: "m3",
      offer: ["Slimes got into the millrace. The wheel's stopped anyway, but it's the principle of the thing.", "Clear out eight. They smell like wet bread and regret."],
      doneLines: ["The water runs clean again. Still doesn't turn the wheel. One miracle at a time.", "Here's your pay, and a loaf. Don't tell Mira I give bread away."],
      reward: { gold: 60, xp: 80, item: "hp" } },
    { id: "s_leather", giver: "blacksmith", title: "A Grip That Holds", obj: "Bring Borin 3 wild leather",
      log: "Borin will wrap your grip in meadow leather so it never slips. He needs three hides.",
      need: { mat: "wild-leather", n: 3 }, after: "m2",
      offer: ["Three hides of wild leather from the meadows. That's all I ask.", "A weapon's only as good as the hand on it. And the hand's only as good as the grip."],
      doneLines: ["Good hides. Tough, like the land they came off.", "There. Hold it. Feel that? That's a grip you could hang from a cliff. Please don't."],
      reward: { gold: 70, xp: 90 } },
    { id: "s_lanterns", giver: "lamplighter", title: "The Lantern Register", obj: "Read the Willowmere register",
      log: "Marrow keeps a register of every lost thing a lantern burns for. He'd like someone else to read it, just once.",
      need: { read: "l_g_lantern" }, after: "m7",
      offer: ["Every lantern has a line in the register, on the stone by the gate. Nobody reads it but me.", "Read it, would you? A lost thing should be remembered by more than one old man."],
      doneLines: ["You read it all? Even the bucket? Hollin will be touched. Or annoyed.", "Thank you. The lanterns feel lighter. That's not how light works, but there it is."],
      reward: { gold: 60, xp: 120, item: "mp" } },
    { id: "s_cat", giver: "child", title: "Why Won't the Cat Talk to Me?", obj: "Ask Duchess the Cat why she ignores Wren",
      log: "Little Wren is sure Duchess the Cat talks to everyone but her. Someone has to ask.",
      need: { talk: "cat" }, after: "m1",
      offer: ["The cat talks to everyone. Everyone! But she won't talk to me.", "Can you ask her why? She likes heroes. Well. She tolerates them."],
      doneLines: ["She said I'm too loud and my shoes squeak? ...She's right. I'll get new shoes.", "Thank you! Here, take this. I found it. Don't ask where."],
      reward: { gold: 50, xp: 60, item: "hp" } },
    { id: "s_scorpions", giver: "caravan", title: "Glass Stings", obj: "Kill 8 scorpions in the dunes",
      log: "Scorpions keep nesting in Dustwatch's water barrels. Qadira wants them gone, and she isn't paying for the barrels.",
      need: { kill: "scorpion", n: 8, prov: "d" }, after: "m10",
      offer: ["Scorpions are nesting in the water barrels. Their shells are hard as glass. So is my patience.", "Eight of them. And don't break the barrels. I know how heroes swing."],
      doneLines: ["The barrels are safe. The water is safe. I almost like you.", "Your pay. Full price. Don't get used to it."],
      reward: { gold: 140, xp: 380 } },
    { id: "s_glass", giver: "merchant", title: "God-Tears, Fairly Priced", obj: "Bring Mira 3 sand-glass",
      log: "Mira wants sand-glass from the dunes. She says she'll sell it as 'god-tears'. Fairly priced. Ninefold.",
      need: { mat: "sand-glass", n: 3 }, after: "m10",
      offer: ["Sand-glass from the dunes. Three pieces. I'll call them 'god-tears' and sell them very fairly.", "Fairly, I said! Ninefold is fair when the gods are dead. Supply and demand."],
      doneLines: ["Oh, they're beautiful. They'll be twice as beautiful at nine times the price.", "Here's your share. Yes, it's small. You're a hero. You do this for the love of it."],
      reward: { gold: 160, xp: 400, item: "mp" } },
    { id: "s_tea", giver: "pell", title: "Tam's Strong Tea", obj: "Ask Old Tam in Aurelia for his tea recipe",
      log: "Pell can't stay awake on guard. He has heard that Old Tam's tea could wake the gods. Allegedly.",
      need: { talk: "innkeeper" }, after: "m10",
      offer: ["Old Tam's tea, in Aurelia. They say one cup could wake the gods. I just need it to wake me.", "Get me the recipe. I'd go myself, but it's a long walk, and I'd fall asleep on the way."],
      doneLines: ["'Boil it till it apologises.' That's the whole recipe? ...I'll try it. Tomorrow. After a nap.", "Thanks, friend. Here. Found this while I was... watching. Very closely. With my eyes shut."],
      reward: { gold: 120, xp: 350, item: "elixir" } },
    { id: "s_bounty", giver: "quest", title: "Bounty: The Sunset-Eater", obj: "Defeat {B:sandworm}",
      log: "The oldest bounty on Bram's board: {B:sandworm}. The paper has gone yellow. The reward has not.",
      need: { boss: "sandworm" }, after: "m10",
      offer: ["Oldest bounty on the board. My father posted it. His father wrote the reward.", "{B:sandworm}. Bring me proof and I'll finally take that paper down. It's been driving me mad."],
      doneLines: ["You did it. I can take down the paper. ...There's a smaller paper under it. Never mind.", "Your reward. Three generations of Bram thank you."],
      reward: { gold: 220, xp: 500 } },
    { id: "s_imps", giver: "forewoman", title: "Sparks in the Shafts", obj: "Kill 10 ember imps on the volcano",
      log: "Ember imps keep setting fire to Brakka's mine timbers, and they giggle while they do it.",
      need: { kill: "emberimp", n: 10, prov: "v" }, after: "m17",
      offer: ["Ember imps. Sparks that never landed. They burn my timbers and giggle about it.", "Ten. Put out ten of them. I'll pour you a coffee. As a threat, if you refuse."],
      doneLines: ["Quiet in the shafts. No giggling. My diggers can hear themselves swear again.", "Here. Pay, and no coffee. You've earned that much."],
      reward: { gold: 260, xp: 900 } },
    { id: "s_markers", giver: "cole", title: "Names for the Graves", obj: "Bring Cole 4 ash-ore",
      log: "Cole's grave-markers crack in the heat. Ash-ore holds a carved name for a hundred years.",
      need: { mat: "ash-ore", n: 4 }, after: "m21",
      offer: ["The markers crack in the heat, and the names go with them. A name should outlast its owner.", "Four pieces of ash-ore. I'll carve them slow. There's no hurry, up here."],
      doneLines: ["Good ore. Heavy. They'll hold a name a hundred years.", "I carved one blank, for no one in particular. Someone always comes. Thank you."],
      reward: { gold: 280, xp: 1000, item: "hp" } },
    { id: "s_dragonlore", giver: "sage", title: "The Last Breath", obj: "Read the tablet near the crater",
      log: "Sage Elowen has every tablet copied but one: the inscription by the crater, where no scribe dared to sit.",
      need: { read: "l_v_dragon" }, after: "m17",
      offer: ["One tablet I never copied. By the crater. My scribes kept catching fire. Professionally, it was a setback.", "Read it for me. Remember every word. I'll take it down by candle."],
      doneLines: ["'Not a monster but a mourner.' Oh. Oh, that changes the whole shelf.", "Thank you. Here, for the road. Take an elixir. Take two. Scholars hoard them for no reason."],
      reward: { gold: 240, xp: 950, item: "elixir" } },
    { id: "s_wolves", giver: "captain", title: "The Silent Pack", obj: "Kill 8 frost wolves in the highlands",
      log: "A pack of frost wolves stalks the tower's supply path. They never howl, which is how you know they're close.",
      need: { kill: "frostwolf", n: 8, prov: "s" }, after: "m24",
      offer: ["A silent pack is hunting our supply path. My cook is three carts behind on soup.", "Eight wolves. Then the carts come through and the soup comes back. Morale depends on it."],
      doneLines: ["The carts are through. Soup tonight. You've done more for this tower than its last three captains.", "Including me. Here."],
      reward: { gold: 420, xp: 1800 } },
    { id: "s_arrow", giver: "hunter", title: "One Last Arrowhead", obj: "Bring Old Hask 3 frost-ore",
      log: "Old Hask wants to forge one last arrowhead from frost-ore. Not to hunt with. To hang over his door.",
      need: { mat: "frost-ore", n: 3 }, after: "m24",
      offer: ["Frost-ore. Three pieces. Borin will forge me one last arrowhead.", "Not for hunting. My hunting's done. I want to hang it over the door, so the house remembers."],
      doneLines: ["That's the stuff. Rings in the cold like a bell. Like the light in the peaks, almost.", "Take this. My old pouch. Don't laugh at what's in it."],
      reward: { gold: 400, xp: 1700, item: "elixir" } },
    { id: "s_tape", giver: "stargazer", title: "The Tape Labelled 2011", obj: "Find and read the tape near {B:keys}'s cave",
      log: "The trappers talk about a spool of tape in a metal case, up by the last cave. Ilse will not sleep until she knows what is on it.",
      need: { read: "l_s_tape" }, after: "m27",
      offer: ["The trappers found a tape in a humming case near the last cave. A label: 2011. Two-zero-one-one!", "What is a 2011? A year? A code? A name? Read it. Tell me everything. I've made tea."],
      doneLines: ["'Recovered from the Jupiter Tape.' Jupiter! I have no idea what that is and I love it.", "Someone laughing. Someone saying it would be a key. Whoever made that warden had a sense of humour."],
      reward: { gold: 450, xp: 2000 } }
  ],

  lore: [
    { id: "l_h_fountain", n: "The Fountain Rim", prov: "h", near: "aurelia",
      text: "This fountain was built to catch the noon light and throw it across the whole square. Each year the masons cut a line in the rim where the light now stops. The first lines are a hand's width apart. The newest are close enough to touch." },
    { id: "l_h_chapel", n: "Chapel Litany", prov: "h", near: "aurelia",
      text: "Green Hearth, who fed us. Noon King, who warmed us. Anvil-Heart, who armed us. White Quiet, who let us rest. Four we name, and a fifth we do not, for the fifth was the road they came by. Let the road be remembered when the walkers are gone." },

    { id: "l_g_vow", n: "The Wardens' Vow", prov: "g", near: "stag",
      text: "We, the sixteen, take the hearts of the four and hold them until the gods wake. We will not yield them to thief, to king, or to time. If we forget our names, let us remember this. If we forget this, let us still hold on. And if one comes to take them gently, may we have the grace to let go." },
    { id: "l_g_mill", n: "Millstone Carving", prov: "g", near: "g1",
      text: "At harvest the Green Hearth walked the fields and the wheat bent toward her like a crowd toward a queen. We ground the first sack in her name and left the flour on the stone for her. The morning after she died, the flour was still there. We left it. It is still there." },
    { id: "l_g_lantern", n: "Willowmere Register", prov: "g", near: "g2",
      text: "Lost: my wife, to the fever winter. Lost: the colour green, mostly. Lost: the road to the east village, to the flood. Lost: Hollin's good bucket (suspect boars). Lost: my hope, briefly; found again, under a sheep. Each line has a lantern. None of them has gone out." },
    { id: "l_g_star", n: "The Warm Stone", prov: "g", near: "boar",
      text: "Dug from the clay of the east field in the year the wells froze: a stone the size of a loaf, white as a tooth, warm in the deepest frost. At night it hums. The plough would not mark it. We sent it north to the Watch, who asked for any such stone and paid in silver without a question. Odd folk, up north." },
    { id: "l_g_mushroom", n: "Notice to Foragers", prov: "g", near: "mushroom",
      text: "By order of the Fernhollow council: Do not lick the glowing mushrooms. Do not bow to the large mushroom. Do not accept a crown, title or kingdom from the large mushroom. This means you, Dennet. Dennet, we are serious." },

    { id: "l_d_sky", n: "The Boat of the Night", prov: "d", near: "sandworm",
      text: "Before the four walked the land, a boat sailed down out of the night with no sail and no oar, ribbed with white metal. It came to rest far north, where the snow is. Four stepped out of it, and the land, having nothing else to call them, called them gods. A fifth thing did not step out. It stayed, and waited, and waits still." },
    { id: "l_d_scarab", n: "Decree of the Two Thrones", prov: "d", near: "scarab",
      text: "Let it be known: the throne is two thrones and the crown two crowns, and any who bow to one must bow to the other at the same depth, or face the sting. The Noon King set {B:scarab} to guard his shard, two hands for one gift. They have never once agreed. They have never once let go." },
    { id: "l_d_tomb", n: "Inscription at the Sealed Tomb", prov: "d", near: "pharaoh",
      text: "Here sleeps the warmth of the Noon King. Here wakes the one who keeps it. The door is sealed from within, by choice, for love. Do not knock. If you must knock, knock gently. The keeper inside has not had a visitor in a thousand years and may not remember how to be glad of one." },
    { id: "l_d_glass", n: "Glassgate Lintel", prov: "d", near: "d2",
      text: "The gate does not face the city. It faces north, across a thousand miles of nothing, toward the place the boat of the night came down. The builders wrote: 'We keep the door open for when they go home.' The sun melted the words to glass. They can still be read, green and runny, at noon." },
    { id: "l_d_receipt", n: "A Very Old Receipt", prov: "d", near: "d1",
      text: "One cup of well water: 3 gold. Shade, per hour: 2 gold. Looking at the shade: 1 gold. Asking about the price of shade: 1 gold. Signed, Mirabel of Dustwatch, merchant. Historians believe the family is still in business. Historians have been asked to stop saying so in Aurelia." },

    { id: "l_v_starmetal", n: "Forge Ledger, Page Nine", prov: "v", near: "volcano13",
      text: "Received from the Watch in the north: one ingot, sky-fallen. Heated nine days. It did not soften. It did not glow. It hummed. The Anvil-Heart set down his hammer and laughed and said, 'This is from home.' We did not ask what he meant. We should have asked." },
    { id: "l_v_forge", n: "The Smith's Prayer", prov: "v", near: "forge",
      text: "Strike, and the metal remembers. Strike, and the fire forgets. Vulkhar taught that a blade is only grief made useful. When he died, his apprentice would not stop working the anvil, for fear the mountain would forget the sound. Now {B:forge} works it still, and the mountain remembers nothing else." },
    { id: "l_v_dragon", n: "The Last Breath", prov: "v", near: "dragon",
      text: "When the Anvil-Heart died, he breathed out once, long and slow, and the breath would not leave the mountain. It curled in the crater and grew wings out of smoke. Fear it if you must, but know what it is. Not a monster but a mourner, who will not let the last warm air of a god go cold." },
    { id: "l_v_bunker", n: "Scratches on the Bunker Wall", prov: "v", near: "v1",
      text: "Day 1: struck ash-ore. Day 40: struck more. Day 212: the golem walked past the door counting. Stopped at 'nine hundred'. Started again. Day 409: coffee still bad. Day 410: coffee worse. Day 411: someone added ash to the coffee 'for flavour'. Investigation ongoing." },
    { id: "l_v_ash", n: "Emberfall Grave-Stones", prov: "v", near: "v2",
      text: "Here lies Dorrit, who dug too deep. Here lies Ash-Anna, who sang to the lava. Here lies a stranger who came up the slope, sat down, and was still. The ash falls on all of them the same. Cole sweeps the names clean every morning, so the mountain knows who it kept." },

    { id: "l_s_hatch", n: "Star Chart on Humming Metal", prov: "s", near: "s2",
      text: "Scratched into a plate of white metal: stars, more than any sky here holds, and one line drawn from a far star down to the peak of Frostpeak. Beside it, a drawing of a door with no handle. Under the door, in the old warden script: 'It opens for the warden that is itself a key.' The plate hums softly. It never stops." },
    { id: "l_s_tape", n: "A Tape Labelled 2011", prov: "s", near: "keys",
      text: "A spool of brittle tape in a case of star-metal. The label reads: '2011. Recovered from the Jupiter Tape. DO NOT ERASE.' Held to the ear, the case still whispers: laughter, a crowd, and one voice saying 'trust me, it'll be a key.' Whatever this was, someone loved it enough to send it across the stars." },
    { id: "l_s_watch", n: "Hearthpost Beacon Log", prov: "s", near: "s1",
      text: "Duty of the Watch, as handed down: keep the beacon lit and pointed up. Buy any warm stone or humming metal found in the realm. Send it to the peaks. Do not ask. Later hand, cramped: 'Light in the peaks blinked back tonight. Three, pause, three. Who is answering?'" },
    { id: "l_s_yeti", n: "Claw Marks in the Pass", prov: "s", near: "yeti",
      text: "Deep scratches climb the pass wall, too regular to be random: a tally of days, thousands of them. Near the top the tally breaks off, and someone has scratched a single shape instead. Trappers argue whether it is a door or a key. Whoever made it had very large hands and a great deal of time." },
    { id: "l_s_wraith", n: "Words in the Frost", prov: "s", near: "wraith",
      text: "Written in frost on the lake, renewed every night: I will not go. I will not go. She told me to rest, and I will not go. The White Quiet gave her warden leave to sleep when she died. The warden refused. The cold, which keeps everything, kept that too." }
  ],

  cutscenes: {
    c_wake: [
      { who: null, say: "The bells of Aurelia ring for no one. They have rung that way for a thousand years.", cam: "place:aurelia" },
      { who: "innkeeper", say: "Up you get. You slept a day and a night, and you snored through both.", cam: "npc:innkeeper" },
      { who: "innkeeper", say: "The Keeper found you on the north bridge, cold as a coin. She's asked for you. Chapel, by the fountain." },
      { who: "hero", say: "...Where am I?", cam: "hero" },
      { who: "innkeeper", say: "Aurelia. The last warm city in the realm. Breakfast is extra." }
    ],
    c_shards: [
      { who: "keeper", say: "Once, four gods held up the sky. The Green Hearth. The Noon King. The Anvil-Heart. The White Quiet.", cam: "npc:keeper" },
      { who: "keeper", say: "They died. No one knows why. Their hearts broke into sixteen shards, and the world began to dim." },
      { who: "keeper", say: "Sixteen wardens swore to hold the shards until the gods returned. The gods did not return." },
      { who: "keeper", say: "Now the wardens are mad with waiting, and the light goes out a little more each year." },
      { who: "keeper", say: "Take the shards back. Each will wake a power in you. Together, they may wake the world." },
      { who: "hero", say: "And the wardens?", cam: "hero" },
      { who: "keeper", say: "Set them free. It is the only mercy left to give them.", cam: "npc:keeper" }
    ],
    c_meadows: [
      { who: null, say: "Whisperleaf Meadows. The grass still grows here, but it grows grey at the tips.", cam: "place:g1" },
      { who: "miller", say: "A traveller walking toward the wardens? Haven't seen one in years. Sit, eat, then go and be brave.", cam: "npc:miller" },
      { who: "miller", say: "The wheel stopped the night the gods fell. I oil it every morning anyway. Habit. Hope. Same thing." },
      { who: "miller", say: "The boars hold the grave-mounds east of here. They'll charge anything that sets foot on them." },
      { who: "hero", say: "Then I'll set foot on them.", cam: "hero" },
      { who: "miller", say: "Ha! Bring back my good bucket if you see it.", cam: "npc:miller" }
    ],
    c_first_shard: [
      { who: null, say: "The shard rises from the fallen warden like a coal lifted out of ash.", cam: "hero" },
      { who: null, say: "It is warm. It hums one low note, and for a breath the grey grass around you turns green." },
      { who: "hero", say: "...It's singing." },
      { who: null, say: "Far away, in a chapel by a fountain, one candle burns a little brighter.", cam: "npc:keeper" },
      { who: null, say: "A power stirs in you. The Green Hearth remembers how to fight.", cam: "hero" }
    ],
    c_dunes: [
      { who: null, say: "Sunscar Dunes. Where the Noon King died, noon never quite ends.", cam: "place:d1" },
      { who: "caravan", say: "Water first, questions after. That's the rule of the well. Second rule: the water isn't free.", cam: "npc:caravan" },
      { who: "caravan", say: "You're the shard-taker? The scarabs have been restless since the meadows went green again." },
      { who: "caravan", say: "Out here we say the sun is grieving. It looks down all day for someone it lost." },
      { who: "hero", say: "Who did it lose?", cam: "hero" },
      { who: "caravan", say: "Everyone, friend. Drink.", cam: "npc:caravan" }
    ],
    c_volcano: [
      { who: null, say: "Ashfall Volcano. The Anvil-Heart's forge still glows, and no one is left to work it.", cam: "place:v1" },
      { who: "forewoman", say: "Shut the door! Ash gets into everything. Teeth. Boots. Dreams.", cam: "npc:forewoman" },
      { who: "forewoman", say: "We dig ash-ore. The mountain lets us, mostly. Some days it rumbles like it wants its smith back." },
      { who: "forewoman", say: "{B:golem} walks the lava field at night. We hear it counting its steps." },
      { who: "hero", say: "Counting?", cam: "hero" },
      { who: "forewoman", say: "To a thousand, then back to one. Waiting for a number that never comes, I think.", cam: "npc:forewoman" }
    ],
    c_frost: [
      { who: null, say: "Frostpeak Highlands. Snow falls here even in summer, slow and quiet as a held breath.", cam: "place:s1" },
      { who: "captain", say: "Halt. ...No, go on. I say halt to everyone. The tower gets lonely.", cam: "npc:captain" },
      { who: "captain", say: "The beacon has burned since before Aurelia had a name. We don't know who it signals." },
      { who: "captain", say: "Lately, something signals back. A light in the high peaks. Three blinks. A pause. Three blinks." },
      { who: "hero", say: "What does it want?", cam: "hero" },
      { who: "captain", say: "If you find out, tell me first. I've a bet on with the cook.", cam: "npc:captain" }
    ],
    c_hum: [
      { who: null, say: "Night at Last Light. The fire burns low. Then the floor begins to hum.", cam: "place:s2" },
      { who: "lodge", say: "There it is. Every night now. The dogs won't sleep. Neither do I.", cam: "npc:lodge" },
      { who: null, say: "The note is the same one your shards sing. Under the mountain, something is answering them.", cam: "hero" },
      { who: "hero", say: "It's calling the shards." },
      { who: "lodge", say: "Then it's calling you. Wear a scarf.", cam: "npc:lodge" }
    ],
    c_keys_fall: [
      { who: null, say: "{B:keys} falls with a sound like a thousand locks clicking shut at once.", cam: "boss:keys" },
      { who: null, say: "The last shard rises from the brass. Where the warden stood, the snow melts back from a curve of white metal." },
      { who: null, say: "The ground hums. The note is clean now, as if a door has heard its key.", cam: "hero" },
      { who: "hero", say: "...What is that?" },
      { who: null, say: "Far south in Aurelia, every candle in the chapel lights itself.", cam: "npc:keeper" }
    ],
    c_dawn: [
      { who: null, say: "Sixteen shards. Four hearts, carried home in one bearer.", cam: "place:aurelia" },
      { who: null, say: "Over Aurelia, for the first time in a thousand years, the sky is blue." },
      { who: "keeper", say: "Look at it. I had forgotten it was ever this colour. Go on. I won't tell anyone you cried.", cam: "npc:keeper" },
      { who: "keeper", say: "But the shards still hum toward the north. The gods' hearts are not finished with us." },
      { who: "keeper", say: "Ilse is calling for you from the observatory. She has not slept in three days. Go." }
    ],
    c_ship: [
      { who: null, say: "Beneath Frostpeak, under a thousand years of snow, a ship lies sleeping.", cam: "place:ship" },
      { who: "stargazer", say: "Ribs of star-metal. A hull with no seams. The gods didn't fall from the sky. They sailed down from it.", cam: "npc:stargazer" },
      { who: "keeper", say: "Then they were travellers. Far from home, like you. And they never got back.", cam: "npc:keeper" },
      { who: null, say: "In the hatch is a keyhole. The key you took from {B:keys} fits it perfectly. It turns. Something clicks.", cam: "hero" },
      { who: null, say: "A soft chime. Pale letters glow on the metal: NOT READY. Calm, patient, almost kind." },
      { who: "stargazer", say: "It knows us. It's waiting. For power, perhaps. Or a pilot. Or a crew.", cam: "npc:stargazer" },
      { who: "keeper", say: "Then we wait with it. We are very good at waiting, in this world.", cam: "npc:keeper" },
      { who: null, say: "To be continued.", cam: "place:ship" }
    ]
  },

  bestiary: {
    slime: "Puddles of old rain that learned to want things. Mostly your boots.",
    sproutling: "Seedlings from the Green Hearth's grave. They grow toward anything warm, then bite it.",
    scorpion: "Dune scorpions with shells like glass. Their sting still remembers the Noon King's heat.",
    cactling: "Walking cacti that hoard water and grudges. Do not hug. People have tried.",
    skeleton: "Miners the mountain kept. They still swing their picks, out of habit more than malice.",
    emberimp: "Sparks from a dead god's anvil that never landed. They giggle when things burn.",
    frostwolf: "Wolves of the White Quiet. They hunt in silence, because she taught them how.",
    icesprite: "Small cold lights drifting over the snow, humming a note they cannot explain.",
    wolf: "Grey hunters of the borderlands, hungry ever since the seasons went wrong.",
    bandit: "Desperate folk who decided the end of the world was a business opportunity.",
    wisp: "A light that lost its lantern. It follows travellers, hoping one of them is the way home."
  }
};
