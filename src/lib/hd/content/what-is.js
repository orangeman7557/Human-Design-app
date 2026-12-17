// "What is Human Design?" — the opening of the initial report (intro, the ant
// analogy and the life experiment), per language. It lives in its own small
// module, not only inside the content packs, because the home renders it as its
// first FAQ answer: the home is prerendered and must not pull the full packs
// (~526 KB of prose) into its bundle. The packs reference these same objects, so
// the report and the home never drift apart.

export const WHAT_IS = {
  "es": {
    "intro": {
      "title": "Qué es el Diseño Humano",
      "paragraphs": [
        "El Diseño Humano es un sistema de autoconocimiento que combina astrología, el *I Ching*, el árbol de la vida cabalístico, los chakras y algo de lenguaje físico-cuántico. A partir de tu fecha, hora y lugar de nacimiento genera una \"carta\" (el gráfico o [*bodygraph*](section:chart)) que describe cómo está diseñada tu energía: cómo tomas decisiones bien, cómo gastas y recuperas energía, y cómo interactúas mejor con el mundo. No se considera ciencia —conviene decirlo claro— sino un marco simbólico; su valor está en si te resulta útil como espejo, no en que sea demostrable."
      ]
    },
    "ants": {
      "title": "La analogía de las hormigas",
      "paragraphs": [
        "Para explicar el Diseño Humano, podemos usar a las hormigas como símil: en un hormiguero no hay una \"hormiga genérica\", hay exploradoras que salen a rastrear, soldados construidas para defender, obreras que mantienen el nido y una reina cuya función es otra por completo. Ninguna es mejor; cada una está hecha para una forma de operar distinta, y el hormiguero funciona precisamente porque no son todas iguales. Pedirle a una exploradora que haga el trabajo de una soldado es agotarla en algo para lo que no está diseñada.",
        "Con las personas pasa algo parecido: tenemos maneras distintas de actuar y de relacionarnos en función de nuestra propia energía y diseño. El error habitual es suponer que todos deberíamos rendir, decidir o arrancar igual. El Diseño Humano propone lo contrario, y a esas diferentes maneras las llama [tipos](section:type). Lo valioso del marco es esa mirada: **deja de medirte con la vara de otro diseño**."
      ]
    },
    "experiment": {
      "title": "El Diseño Humano como experimento vital",
      "paragraphs": [
        "El Diseño Humano no se presenta necesariamente como una verdad en la que creer ciegamente, sino como un **experimento para probar**: en lugar de adoptarlo como dogma, la propuesta es que vivas según tu diseño y observes, en tu propia vida, si las cosas fluyen mejor.",
        "El experimento es fácil de enunciar (aunque lleve su tiempo ponerlo en práctica): **tomar tus decisiones según [tu estrategia](section:strategy) y [tu autoridad](section:authority)** —las dos claves en las que poner el foco cuando mires tu carta— en vez de dejarte llevar por lo que se espera de ti, por la prisa, por la cabeza o por los mecanismos y patrones que llevas aplicando toda tu vida. Poco a poco, esto te devuelve a tu manera natural de funcionar. A este proceso se le llama **desacondicionamiento**, y es, en el fondo, de lo que va todo lo demás."
      ]
    }
  },
  "en": {
    "intro": {
      "title": "What Human Design Is",
      "paragraphs": [
        "Human Design is a system for getting to know yourself. It borrows from astrology, the *I Ching*, the kabbalistic tree of life, the chakras, and a little quantum-physics vocabulary. Give it your date, time and place of birth and it draws a \"chart\" — the [*bodygraph*](section:chart) — describing how your energy is wired: how you make good decisions, how you spend and recover energy, and how you work best with the world around you. It isn’t science, and that’s worth saying plainly. It’s a symbolic framework, and its worth lies in whether you find it useful as a mirror, not in whether it can be proven."
      ]
    },
    "ants": {
      "title": "The Ant Analogy",
      "paragraphs": [
        "Think of an ant colony. There is no such thing as a generic ant: there are scouts that go out and explore, soldiers built to defend, workers that keep the nest running, and a queen doing something else entirely. None of them is better than the others. Each is built to work in a particular way, and the colony runs precisely because they are not all the same. Ask a scout to do a soldier’s job and you will wear it out doing something it was never built for.",
        "People are not so different. We each have our own way of acting and relating, shaped by how our energy is put together. The common mistake is assuming we should all perform, decide and get started the same way. Human Design says the opposite, and it calls those different ways [types](section:type). That shift in perspective is the useful part: **stop measuring yourself against someone else’s design.**"
      ]
    },
    "experiment": {
      "title": "Human Design as an Experiment",
      "paragraphs": [
        "Human Design is not asking you to believe it. It is asking you to **try it**. Rather than taking it as doctrine, the invitation is to live according to your design and watch what happens in your own life — whether things run with less friction.",
        "The experiment is simple to describe, even if it takes a while to live: **make your decisions with [your strategy](section:strategy) and [your authority](section:authority)** — the two things to focus on whenever you look at your chart — instead of going along with what is expected of you, or with haste, or with your head, or with the patterns you have been running for years. Bit by bit it brings you back to your natural way of working. That process is called **deconditioning**, and everything else here is in service of it."
      ]
    }
  }
};
