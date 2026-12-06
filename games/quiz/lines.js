// What Duro says aloud as the quiz show's host (window.ECO_LINES). Whole sentences only: the voice is recorded sentence by
// sentence (speech/phrases.mjs lists every one, kit/tools/speech.mjs records the Spanish), and Catalan and English are read by
// the phone's voice. Change a line here and record again (npm run speech; the speech workflow does it on GitHub).
// Numbers are written out in words, so the recorded voice and the phone's voice say them the same way.
(function (root) {
  const LINES = {
    // A run starts (Play, Again): one of these, then the first step.
    greet: [
      { es: '¡Bienvenidos al concurso! Soy Duro, y hoy el dinero lo pongo yo.', ca: 'Benvinguts al concurs! Sóc en Duro, i avui els diners els poso jo.', en: 'Welcome to the show! I am Duro, and today the money is on me.' },
      { es: 'Quince preguntas y un premio que se dobla en cada escalón. ¡Empezamos!', ca: 'Quinze preguntes i un premi que es dobla a cada esglaó. Comencem!', en: 'Fifteen questions and a prize that doubles at every step. Let us begin!' },
      { es: 'Luces, cámara y economía. ¡Que empiece el juego!', ca: 'Llums, càmera i economia. Que comenci el joc!', en: 'Lights, camera, economics. Let the game begin!' },
    ],
    // Each step, before its question (index 0 is step 1).
    step: [
      { es: 'Escalón uno, por cien euros.', ca: 'Esglaó u, per cent euros.', en: 'Step one, for one hundred euros.' },
      { es: 'Escalón dos, por doscientos euros.', ca: 'Esglaó dos, per dos-cents euros.', en: 'Step two, for two hundred euros.' },
      { es: 'Escalón tres, por cuatrocientos euros.', ca: 'Esglaó tres, per quatre-cents euros.', en: 'Step three, for four hundred euros.' },
      { es: 'Escalón cuatro, por ochocientos euros.', ca: 'Esglaó quatre, per vuit-cents euros.', en: 'Step four, for eight hundred euros.' },
      { es: 'Escalón cinco, por mil seiscientos euros: el primer seguro.', ca: 'Esglaó cinc, per mil sis-cents euros: la primera xarxa.', en: 'Step five, for one thousand six hundred euros: the first safety net.' },
      { es: 'Escalón seis, por tres mil doscientos euros.', ca: 'Esglaó sis, per tres mil dos-cents euros.', en: 'Step six, for three thousand two hundred euros.' },
      { es: 'Escalón siete, por seis mil cuatrocientos euros.', ca: 'Esglaó set, per sis mil quatre-cents euros.', en: 'Step seven, for six thousand four hundred euros.' },
      { es: 'Escalón ocho, por doce mil ochocientos euros.', ca: 'Esglaó vuit, per dotze mil vuit-cents euros.', en: 'Step eight, for twelve thousand eight hundred euros.' },
      { es: 'Escalón nueve, por veinticinco mil seiscientos euros.', ca: 'Esglaó nou, per vint-i-cinc mil sis-cents euros.', en: 'Step nine, for twenty-five thousand six hundred euros.' },
      { es: 'Escalón diez, por cincuenta y un mil doscientos euros: el segundo seguro.', ca: 'Esglaó deu, per cinquanta-un mil dos-cents euros: la segona xarxa.', en: 'Step ten, for fifty-one thousand two hundred euros: the second safety net.' },
      { es: 'Escalón once, por ciento dos mil cuatrocientos euros.', ca: 'Esglaó onze, per cent dos mil quatre-cents euros.', en: 'Step eleven, for one hundred and two thousand four hundred euros.' },
      { es: 'Escalón doce, por doscientos cuatro mil ochocientos euros.', ca: 'Esglaó dotze, per dos-cents quatre mil vuit-cents euros.', en: 'Step twelve, for two hundred and four thousand eight hundred euros.' },
      { es: 'Escalón trece, por cuatrocientos nueve mil seiscientos euros.', ca: 'Esglaó tretze, per quatre-cents nou mil sis-cents euros.', en: 'Step thirteen, for four hundred and nine thousand six hundred euros.' },
      { es: 'Escalón catorce, por ochocientos diecinueve mil doscientos euros.', ca: 'Esglaó catorze, per vuit-cents dinou mil dos-cents euros.', en: 'Step fourteen, for eight hundred and nineteen thousand two hundred euros.' },
      { es: 'Última pregunta, por un millón seiscientos treinta y ocho mil cuatrocientos euros.', ca: 'Última pregunta, per un milió sis-cents trenta-vuit mil quatre-cents euros.', en: 'Last question, for one million six hundred and thirty-eight thousand four hundred euros.' },
    ],
    // Before step 11 (the sting).
    risk: [
      { es: 'Entramos en la zona de alto riesgo.', ca: "Entrem a la zona d'alt risc.", en: 'Welcome to the high-stakes zone.' },
    ],
    right: [
      { es: '¡Correcto! Así me gusta.', ca: "Correcte! Així m'agrada.", en: 'Correct! That is how I like it.' },
      { es: '¡Exacto! Subimos un escalón.', ca: 'Exacte! Pugem un esglaó.', en: 'Exactly! Up one step.' },
      { es: '¡Bien visto! El premio se dobla.', ca: 'Ben vist! El premi es dobla.', en: 'Well spotted! The prize doubles.' },
      { es: '¡Respuesta correcta! Sigue así.', ca: 'Resposta correcta! Continua així.', en: 'Right answer! Keep it up.' },
    ],
    // Right on step 5 or 10: the money is safe.
    safe: [
      { es: '¡Correcto! Y ese dinero ya está a salvo: es tu red de seguridad.', ca: 'Correcte! I aquests diners ja estan a salvo: és la teva xarxa de seguretat.', en: 'Correct! And that money is safe now: it is your safety net.' },
    ],
    // Right on step 15.
    top: [
      { es: '¡Correctísimo! Has llegado a la cima.', ca: 'Correctíssim! Has arribat al cim.', en: 'Absolutely right! You made it to the top.' },
    ],
    wrong: [
      { es: 'Oh, no. Esa no era.', ca: 'Oh, no. No era aquesta.', en: 'Oh no. That was not it.' },
      { es: '¡Uy! El mercado no perdona.', ca: 'Ai! El mercat no perdona.', en: 'Ouch! The market shows no mercy.' },
      { es: 'Lo siento. Hoy la suerte no estaba de tu lado.', ca: 'Ho sento. Avui la sort no era al teu costat.', en: 'Sorry. Luck was not on your side today.' },
    ],
    timeUp: [
      { es: '¡Se acabó el tiempo! El tiempo también es dinero.', ca: "S'ha acabat el temps! El temps també són diners.", en: 'Time is up! Time is money too.' },
    ],
    // The helps.
    fifty: [
      { es: 'Cincuenta, cincuenta. Fuera dos respuestas.', ca: 'Cinquanta, cinquanta. Fora dues respostes.', en: 'Fifty fifty. Two answers gone.' },
    ],
    hint: [ // then the question's own hint
      { es: 'Te doy una pista.', ca: 'Et dono una pista.', en: 'Here is a hint.' },
    ],
    market: [ // also shown in the toast
      { es: 'El mercado ha votado. Ojo: los mercados también se equivocan.', ca: "El mercat ha votat. Compte: els mercats també s'equivoquen.", en: 'The market has voted. Careful: markets can be wrong too.' },
    ],
    // Cash out: walking away with the money.
    cash: [
      { es: '¡Te lo llevas! Retirarse a tiempo también es ganar.', ca: "T'ho emportes! Retirar-se a temps també és guanyar.", en: 'You cash out! Knowing when to stop is a win too.' },
      { es: 'Dinero en mano. Una decisión muy prudente.', ca: 'Diners a la mà. Una decisió molt prudent.', en: 'Money in hand. A very prudent choice.' },
    ],
    // The end of a game (after a cash out the cash line is the last word).
    win: [
      { es: '¡Un millón seiscientos treinta y ocho mil cuatrocientos euros! Eso es el interés compuesto.', ca: 'Un milió sis-cents trenta-vuit mil quatre-cents euros! Això és l\'interès compost.', en: 'One million six hundred and thirty-eight thousand four hundred euros! That is compound interest.' },
    ],
    fall: [
      { es: 'Te quedas con tu red de seguridad. ¡Bien jugado!', ca: 'Et quedes la teva xarxa de seguretat. Ben jugat!', en: 'You keep your safety net. Well played!' },
    ],
    zero: [
      { es: 'Esta vez te vas con las manos vacías. ¡Otra partida y lo arreglamos!', ca: "Aquesta vegada te'n vas amb les mans buides. Una altra partida i ho arreglem!", en: 'This time you leave empty-handed. One more game and we will fix it!' },
    ],
  };
  root.ECO_LINES = LINES;
  if (typeof module === 'object' && module.exports) module.exports = LINES;
})(typeof self !== 'undefined' ? self : this);
