# AI Village

A small free-to-use village the player walks around, with a chief of staff and houses for things like weather and radio. It holds no private data.

## Language

**Player**:
The owner of the village, and the character they walk around as.

**Feet**:
The bottom third of a character's figure, which is the only part that bumps into houses, trees, walls and other characters. The head can go over them. A character's position is the middle of its feet.

**Bodyguard**:
The one guard, Bruno, who stands on the path just inside the gate. He is solid, says little, and answers a few prompts with made-up replies. No house owns him, so the settings cannot hide him.

**Room**:
The inside of a house, entered by walking up into its door and left by walking down onto the doormat. The town hall's room has a meeting table that grows with the directors of the houses shown (not the residents). Other rooms have what their house needs: the weather room has a big screen with the forecast of the chosen city (the sky now, and five days ahead), a barometer on the wall, a rug and a globe instead of a table. On a screen wider in shape than the room, the whole room is shown; on others it fills the screen and the view follows the player. Each room is drawn in a place of its own, off to the east of the village.

**Meeting**:
Directors called while the player is in the town hall walk to their own seat at the table, the sides filling north then south from the west, and stay until the player leaves. The player sits at the west head by stopping there, and the chief of staff takes the east head; moving gets the player up.

**Chief of staff**:
The character who follows the player everywhere and chats with them. Currently Matt, who is also the mayor and so the director of the town hall.

**Director**:
A character who lives in a house and looks after one subject, such as weather or radio. They wander the village on their own along random paths, leaving and returning to their house, and now and then drop in on one another's houses, the town hall too, for a short while (see Visit). When the player asks Matt to call them, Matt phones, and then they walk to the player, even into a room, and stop close by to be talked to; after the chat, or a short time with no tap, they go back to wandering. On their own walks, and on the way to a meeting seat, they go round a player who is in the way. With no way round, they give the walk up and later go elsewhere; a visitor first tries for another free place in the same house, and one called to a seat waits for the way to clear. The player taps them to ask pre-defined questions. They are Nuvola (weather), Eirene (calm), Aria (radio), Lumi (cinema) and Clio (library). Nuvola answers from the real forecast of the chosen city (now, today, tomorrow, and whether to take an umbrella), and says so calmly when the forecast cannot be fetched.
_Avoid_: Agent, bot (for the character)

**Visit**:
About one stroll in four ends in another house that is shown: a director walks in, stays 8 to 20 seconds and leaves. In the cinema and the library they sit in any free seat, in the town hall in their own chair at the table, and in the weather, spa and radio rooms they stand at a free spot (such as by the screen, the koi bath or the turntable). They can be tapped and called there as anywhere. A house takes at most two visitors at once, not counting the player, the chief of staff or its own director. The chief of staff and the bodyguard do not visit.

**Call**:
The player asks the chief of staff, in their chat, to call one director or all of them. Matt takes out a phone for a moment, and then the called director walks to the player, following them into a room if need be. Once close by they stand still to be talked to; after the talk, or about 5 seconds with no tap, they go back to their own ways.

**Fence**:
The wall of marble and iron bars around the whole village, so that it reads as one enclosed place. Nobody can walk through it.

**Gate**:
The one way through the fence, at the south edge. It is closed, and blocks walking, until it is opened. The player starts inside the village.

**Spa house**:
The house of Eirene, the director of calm. Her room has a green mat to walk on, a low table, a singing bowl, a bath with koi, and four mats rolled up along the back wall. Outside, a wind chime hangs from the eave and koi swim in the pond at the front. Eirene greets the player, suggests a breathing pattern for tension, sleep or focus, and offers the pomodoro for work, in Italian and English. While she rests at home she sits and meditates. Nothing here is fetched or secret.

**Radio house**:
The house with the radio. Inside are a turntable, a mixing desk and a big speaker, and outside, to the right of the house, stands another; tapping either opens the radio's controls (station, play or pause, volume). The stations are the ten most popular internet streams within 50 km of the weather city, from radio-browser.info, with the last one heard listed too; when they cannot be asked for, or there are none, the last one and three backups. The stream plays wherever the player goes, until it is paused: at full volume in the radio room and by the outdoor speaker, fainter with distance from it, faintest inside other houses, and never silent from distance. It is not heard in the cinema, and comes back on leaving. While the controls are shut, and once there is a station, play or pause and the volume are at the top of the screen, with previous and next for the playlist. With a playlist link set in the settings, the radio also offers YouTube as its source, chosen at the radio; one source plays at a time, and choosing one stops the other. At the radio, buttons go to the previous or next song of the playlist and shuffle it. Only the sound of YouTube is used: its player is in the page but never seen. It may stop with the screen off. While it is heard, the house, the room and both speakers come alive. It also goes quiet for a breathing session, not for the pomodoro. The source, the station, the shuffle and the volume are remembered in this browser, and nothing starts by itself. Hiding the house takes the radio away. Its director is Aria, who answers a hello, what is playing (the station, or the song of the YouTube playlist; a station's song is not known) and which station they suggest: the first of the city's that is not the one playing or last heard. When the city's stations cannot be had, Aria says so and suggests a backup. Asking never changes what plays. She also offers a music quiz.

**Cinema house**:
The house about films, on the east side below the square, with a neon sign, bulbs under its awning and, by night, searchlights. Its room is a theatre: a screen on standby, three rows of seats either side of an aisle, and a popcorn machine. The other directors also drop in (see Visit). The player sits in any free seat by stopping at it, and gets up by moving; the chief of staff takes the free seat nearest to the player's, even one in the row behind. A director on the way to a seat that gets taken makes for another. Its director is Lumi, who says hello and, asked what is showing, opens the list of the films now in cinemas in the country of the chosen city, most popular first, with posters and titles in the chosen language. Buttons above the list filter it by genre, original language, lowest audience score (6, 7 or 8) and the age rating of that country, and to films suitable for children: those rated for young children there or, when unrated, of the family genre; a film with neither is not shown as suitable. The filters are kept until the village is loaded again. Choosing a film from the list, or asking Lumi to recommend a trailer (of the most popular film that matches the filters; when none does, Lumi says so), opens its details: story, genre, running time, age rating of that country, audience score and release date, with a link to a web search for its showtimes in the chosen city; the village has none of its own. In the theatre, a button there projects its trailer, from YouTube, on the room’s screen; the view draws back to show the screen whole, the other controls step aside and nothing moves until it is stopped. Out of the theatre she asks the player to come in. For a film with no trailer, Lumi says so. The posters in the theatre and on the front of the house are those of the top two films; with none to be had, the drawn posters stay. The films come from TMDB, credited under the list, through the village's own server function, which holds the key. When they cannot be had, Lumi says so. Asked which cinemas there are, Lumi lists by name those of the chosen city (within 10 km of its centre), from OpenStreetMap, credited under the list. Each links to its website or, with none listed, to a web search for its name. There is no map. The last list had is remembered in this browser and shown when a new one cannot be had; with neither, Lumi says so. Where the map has no cinema, Lumi says that instead.

**Library house**:
The house of books, on the west side below the radio house, with an owl that blinks on its gable and warm windows. Its room has bookshelves, a big window that shows the weather, the librarian’s desk, a card catalogue, a globe, a reading table with four chairs and two armchairs. The player sits in any free chair or armchair by stopping at it, and gets up by moving; the chief of staff takes the free one nearest to the player’s. The other directors also drop in (see Visit). Its director is Clio, who says hello and, asked to, gives the player something to read for 5, 10 or 30 minutes (see Passage). It has nothing yet to find or time.

**Passage**:
A piece of a real book, of about 1,000, 2,000 or 6,000 words for a read of 5, 10 or 30 minutes (200 words a minute), cut at paragraph breaks and never from the book given last (the village asks for another), starting at a chapter chosen at random from a short list of books per language, kept in the repo. It comes from Wikisource or, when that fails, from Project Gutenberg (read from its mirror, as its site is for people alone), with the book's title and author, a link to the source and its credit. When neither gives one, the answer says it is unavailable. The books are public domain, with no key. The library's server function, `api/books.ts`, gives it. Asking Clio for one, or tapping a bookcase, the desk or the card catalogue (which offers 5, 10 or 30 minutes to choose from), closes the chat if open, and the player takes a book in hand and walks to the free seat nearest (or stays standing when the room has none, or they are outdoors), sits, and opens the book, with a small book opening over their head, while the passage is fetched. Then the player reads it in the **Reading view**: the passage over the whole screen, hiding the village and its controls, with the title, a cover (a plain one with title and author unless the passage brings its own), the credit and a link to the source. Under the title are buttons for the book before (the ones read in this view are kept until it closes), another book, and the language of the books (Italian or English, apart from the village’s own); the passage on screen stays until the new one comes, or when none can be had. It closes, by its button or the Escape key, back to the room, with the player still seated. Walking away or tapping someone before it opens gives the reading up; when the passage cannot be had, the chat opens again and Clio says so calmly, and the player can ask again.

**Quiz**:
Aria's music questions, from Open Trivia DB (CC BY-SA 4.0, credited in the chat), with the questions in English only. One multiple-choice or true/false question at a time, answered with a button; she says right or wrong and offers another. No score is kept, and playback does not change.

**Breathing circle**:
A circle in the spa room that grows on the breath in, holds, shrinks on the breath out and holds, with the words in, hold and out inside it. A session lasts 5 minutes, with one of three patterns (in, hold, out, hold in seconds): Relax 4-4-4-4, Sleep 4-7-8 (no hold after the breath out) and Concentration 5-0-5. A chime sounds at each breath in and each breath out, as long as the breath, and a singing bowl rings when the session ends. The player lies on a mat, chosen at random, which is missing from the rolled ones until they get up by moving. Stopping the session silences the chime at once.

**Pomodoro**:
The spa's timer for work: 25 minutes of work and a 5-minute break, and after four rounds a 15-minute break. The singing bowl rings at each change. The lengths are values in the spa's configuration.

**Session**:
One breathing pattern or the pomodoro, running in the spa room. It runs from the time in the page, not from a clock of its own, and ends when the player stops it or leaves the room: nothing keeps running in the background. A sound can only start from a tap, so the tap that starts a session unlocks them, also on Android.

**House**:
A building in the village, which comes with its director. Every house is free to use: nobody signs in, and nothing in the village is private. The owner chooses which houses to show; the town hall is always shown. A hidden house is left out of the village, director and all.
