import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Award, Clock, Play, RotateCcw, Shuffle, Star, Trophy, AlertTriangle } from 'lucide-react';

const QUESTIONS_PER_ROUND = 15;
const SECONDS_PER_QUESTION = 10;
const POINTS_PER_CORRECT = 10;
const BONUS_ALL_CORRECT = 50;

const CATEGORIES_META = [
  { title: 'Fútbol', icon: '⚽', color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', desc: 'Mundiales, clubes y leyendas' },
  { title: 'Matemáticas', icon: '🧮', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', desc: 'Cálculo ágil y retos lógicos' },
  { title: 'Naturaleza', icon: '🌿', color: '#0D9488', bg: '#F0FDFA', border: '#99F6E4', desc: 'Fauna, ciencia y planeta' },
  { title: 'Religión', icon: '📖', color: '#9333EA', bg: '#FAF5FF', border: '#E9D5FF', desc: 'Historia y relatos bíblicos' },
];

// Banco curado de preguntas auténticas verificadas de las 4 categorías oficiales de Distric House
const TRIVIA_BANK = [
  // --- FÚTBOL ---
  { id: 'fut_01', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Qué selección nacional ganó la Copa del Mundo en Qatar 2022?', options: ['Francia', 'Argentina', 'Brasil', 'Croacia'], correctIndex: 1 },
  { id: 'fut_02', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Qué país tiene el récord de más Copas del Mundo masculinas ganadas (5 títulos)?', options: ['Alemania', 'Italia', 'Brasil', 'Argentina'], correctIndex: 2 },
  { id: 'fut_03', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Quién fue el máximo goleador del Mundial de Brasil 2014 con 6 goles?', options: ['Lionel Messi', 'Thomas Müller', 'James Rodríguez', 'Neymar Jr.'], correctIndex: 2 },
  { id: 'fut_04', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿En qué año ganó la Selección Colombia su primera Copa América?', options: ['1998', '2001', '2004', '2011'], correctIndex: 1 },
  { id: 'fut_05', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Quién anotó el gol del triunfo de Colombia en la final de la Copa América 2001?', options: ['Víctor Aristizábal', 'Iván Ramiro Córdoba', 'Freddy Grisales', 'Mauricio Serna'], correctIndex: 1 },
  { id: 'fut_06', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Quién es el máximo goleador histórico de la Selección Colombia masculina?', options: ['James Rodríguez', 'Radamel Falcao García', 'Arnoldo Iguarán', 'Faustino Asprilla'], correctIndex: 1 },
  { id: 'fut_07', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Cuál es el club con más títulos en la historia de la UEFA Champions League?', options: ['FC Barcelona', 'Bayern Múnich', 'Liverpool', 'Real Madrid'], correctIndex: 3 },
  { id: 'fut_08', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿En qué estadio inglés René Higuita inmortalizó la jugada de "El Escorpión" en 1995?', options: ['Old Trafford', 'Anfield', 'Wembley', 'Stamford Bridge'], correctIndex: 2 },
  { id: 'fut_09', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Qué país ganó la Eurocopa masculina 2024 disputada en Alemania?', options: ['Inglaterra', 'España', 'Francia', 'Países Bajos'], correctIndex: 1 },
  { id: 'fut_10', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Quién marcó el histórico gol del 1-1 de Colombia ante Alemania en Italia 90?', options: ['Carlos Valderrama', 'Freddy Rincón', 'Bernardo Redín', 'Faustino Asprilla'], correctIndex: 1 },
  { id: 'fut_11', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Cómo se llama el torneo de clubes más importante de Sudamérica?', options: ['Copa Sudamericana', 'Copa Libertadores', 'Recopa', 'Copa América'], correctIndex: 1 },
  { id: 'fut_12', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Cuántos minutos dura un tiempo reglamentario regular en fútbol?', options: ['40 minutos', '45 minutos', '50 minutos', '35 minutos'], correctIndex: 1 },
  { id: 'fut_13', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿De qué país es originario el delantero Erling Haaland?', options: ['Suecia', 'Dinamarca', 'Noruega', 'Finlandia'], correctIndex: 2 },
  { id: 'fut_14', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Qué famoso número de camiseta vistió "El Pibe" Valderrama en la Selección Colombia?', options: ['7', '9', '10', '11'], correctIndex: 2 },
  { id: 'fut_15', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Quién marcó el gol de la victoria de España en la final del Mundial 2010?', options: ['Xavi Hernández', 'David Villa', 'Fernando Torres', 'Andrés Iniesta'], correctIndex: 3 },
  { id: 'fut_16', category: 'Fútbol', icon: '⚽', color: '#16A34A', question: '¿Cuántos jugadores por equipo inician en cancha un partido oficial de fútbol?', options: ['9', '10', '11', '12'], correctIndex: 2 },

  // --- NATURALEZA ---
  { id: 'nat_01', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el mamífero más grande que habita en el planeta Tierra?', options: ['Elefante africano', 'Ballena azul', 'Tiburón ballena', 'Cachalote'], correctIndex: 1 },
  { id: 'nat_02', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el animal terrestre más veloz del mundo en carreras cortas?', options: ['León', 'Gacela', 'Guepardo (Chita)', 'Antílope'], correctIndex: 2 },
  { id: 'nat_03', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Qué gas absorben principalmente las plantas durante la fotosíntesis?', options: ['Oxígeno', 'Dióxido de carbono (CO2)', 'Hidrógeno', 'Helio'], correctIndex: 1 },
  { id: 'nat_04', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el río más caudaloso y largo de Sudamérica?', options: ['Río Orinoco', 'Río Magdalena', 'Río Amazonas', 'Río Paraná'], correctIndex: 2 },
  { id: 'nat_05', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el ave nacional emblemática de los Andes en Colombia?', options: ['Águila harpía', 'Cóndor de los Andes', 'Quetzal', 'Guacamaya roja'], correctIndex: 1 },
  { id: 'nat_06', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el planeta más grande de nuestro Sistema Solar?', options: ['Saturno', 'Neptuno', 'Júpiter', 'Urano'], correctIndex: 2 },
  { id: 'nat_07', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuántas patas tiene una araña?', options: ['6 patas', '8 patas', '10 patas', '12 patas'], correctIndex: 1 },
  { id: 'nat_08', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el único mamífero capaz de volar de forma activa?', options: ['Ardilla voladora', 'Murciélago', 'Avestruz', 'Colibrí'], correctIndex: 1 },
  { id: 'nat_09', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el océano más extenso y profundo de la Tierra?', options: ['Océano Atlántico', 'Océano Índico', 'Océano Pacífico', 'Océano Ártico'], correctIndex: 2 },
  { id: 'nat_10', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el árbol nacional de Colombia, famoso en el Valle de Cocora?', options: ['Ceiba', 'Palma de cera del Quindío', 'Guayacán amarillo', 'Roble andino'], correctIndex: 1 },
  { id: 'nat_11', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿A qué temperatura hierve el agua pura al nivel del mar?', options: ['80 °C', '90 °C', '100 °C', '120 °C'], correctIndex: 2 },
  { id: 'nat_12', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Qué órgano del cuerpo humano bombea la sangre a todo el organismo?', options: ['Pulmones', 'Hígado', 'Corazón', 'Riñones'], correctIndex: 2 },
  { id: 'nat_13', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Qué insectos fabrican la miel en colmenas organizadas?', options: ['Hormigas', 'Abejas', 'Mariposas', 'Libélulas'], correctIndex: 1 },
  { id: 'nat_14', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el satélite natural de la Tierra?', options: ['Marte', 'Fobos', 'La Luna', 'Titán'], correctIndex: 2 },
  { id: 'nat_15', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Cuál es el país con mayor biodiversidad de aves y orquídeas del mundo?', options: ['México', 'Colombia', 'Australia', 'Sudáfrica'], correctIndex: 1 },
  { id: 'nat_16', category: 'Naturaleza', icon: '🌿', color: '#0D9488', question: '¿Qué mineral natural es conocido por ser el más duro del planeta?', options: ['Cuarzo', 'Oro', 'Diamante', 'Esmeralda'], correctIndex: 2 },

  // --- RELIGIÓN ---
  { id: 'rel_01', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿En qué ciudad nació Jesús según los Evangelios?', options: ['Nazaret', 'Jerusalén', 'Belén', 'Jericó'], correctIndex: 2 },
  { id: 'rel_02', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Quién construyó un gran arca de madera para salvar a su familia y a los animales del diluvio?', options: ['Abraham', 'Moisés', 'Noé', 'David'], correctIndex: 2 },
  { id: 'rel_03', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Qué joven pastor venció al gigante filisteo Goliat con una honda y una piedra?', options: ['Salomón', 'Sansón', 'David', 'Samuel'], correctIndex: 2 },
  { id: 'rel_04', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Quién bautizó a Jesús en las aguas del río Jordán?', options: ['Simón Pedro', 'Juan el Bautista', 'Pablo', 'Moisés'], correctIndex: 1 },
  { id: 'rel_05', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Cuántos apóstoles principales escogió Jesús durante su ministerio?', options: ['7', '10', '12', '14'], correctIndex: 2 },
  { id: 'rel_06', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Cuál fue el primer milagro público de Jesús en las bodas de Caná?', options: ['Multiplicar los panes', 'Caminar sobre el agua', 'Convertir el agua en vino', 'Calmar la tempestad'], correctIndex: 2 },
  { id: 'rel_07', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Cuál es el primer libro de toda la Biblia?', options: ['Éxodo', 'Salmos', 'Génesis', 'Mateo'], correctIndex: 2 },
  { id: 'rel_08', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Qué profeta abrió las aguas del Mar Rojo con la ayuda de Dios para liberar al pueblo de Israel?', options: ['Elías', 'Moisés', 'Josué', 'Isaías'], correctIndex: 1 },
  { id: 'rel_09', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Qué milagro realizó Jesús para alimentar a una multitud de más de 5.000 personas?', options: ['Multiplicó cinco panes y dos peces', 'Hizo llover trigo', 'Convirtió piedras en pan', 'Multiplicó uvas y miel'], correctIndex: 0 },
  { id: 'rel_10', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Cuál es la oración principal que Jesús enseñó a sus discípulos?', options: ['El Salmo 23', 'El Padre Nuestro', 'El Credo', 'Las Bienaventuranzas'], correctIndex: 1 },
  { id: 'rel_11', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Qué profeta fue tragado por un gran pez tras huir de ir a Nínive?', options: ['Daniel', 'Jonás', 'Jeremías', 'Amós'], correctIndex: 1 },
  { id: 'rel_12', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿En qué monte recibió Moisés las tablas de los Diez Mandamientos?', options: ['Monte Carmelo', 'Monte Sinaí', 'Monte de los Olivos', 'Monte Tabor'], correctIndex: 1 },
  { id: 'rel_13', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿A qué amigo de Betania resucitó Jesús después de cuatro días en el sepulcro?', options: ['Zaqueo', 'Lázaro', 'Nicodemo', 'Bartimeo'], correctIndex: 1 },
  { id: 'rel_14', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Qué rey de Israel fue famoso en la Biblia por su extraordinaria sabiduría?', options: ['Saúl', 'Salomón', 'Ezequías', 'Josías'], correctIndex: 1 },
  { id: 'rel_15', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Quién fue arrojado al foso de los leones y salió ileso por su fe en Dios?', options: ['José', 'Daniel', 'Gedeón', 'Nehemías'], correctIndex: 1 },
  { id: 'rel_16', category: 'Religión', icon: '📖', color: '#9333EA', question: '¿Cuál es el último libro del Nuevo Testamento en la Biblia?', options: ['Hechos', 'Romanos', 'Judas', 'Apocalipsis'], correctIndex: 3 },

  // --- MATEMÁTICAS ---
  { id: 'mat_01', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 9 x 8?', options: ['64', '72', '76', '81'], correctIndex: 1 },
  { id: 'mat_02', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 800 dividido entre 8?', options: ['10', '80', '100', '120'], correctIndex: 2 },
  { id: 'mat_03', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: 'Si un auto viaja a 80 km/h constantes durante 3 horas, ¿cuántos kilómetros recorre?', options: ['160 km', '200 km', '240 km', '280 km'], correctIndex: 2 },
  { id: 'mat_04', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Qué pesa más: un kilogramo de hierro o un kilogramo de algodón?', options: ['El hierro', 'El algodón', 'Pesan exactamente lo mismo (1 kg)', 'Depende del clima'], correctIndex: 2 },
  { id: 'mat_05', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 11 x 11?', options: ['111', '121', '131', '141'], correctIndex: 1 },
  { id: 'mat_06', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 500 + 450 - 150?', options: ['700', '750', '800', '850'], correctIndex: 2 },
  { id: 'mat_07', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: 'Si un padre tiene 40 años y su hijo la cuarta parte de su edad, ¿cuántos años tiene el hijo?', options: ['8 años', '10 años', '12 años', '14 años'], correctIndex: 1 },
  { id: 'mat_08', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuál es el número primo más pequeño de dos dígitos?', options: ['10', '11', '13', '15'], correctIndex: 1 },
  { id: 'mat_09', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 7 x 7?', options: ['42', '47', '49', '56'], correctIndex: 2 },
  { id: 'mat_10', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuántos minutos hay en 2 horas y media?', options: ['120 minutos', '140 minutos', '150 minutos', '160 minutos'], correctIndex: 2 },
  { id: 'mat_11', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: 'Si divides una pizza en 8 porciones iguales y comes 2, ¿qué fracción comiste?', options: ['1/8', '1/4 (un cuarto)', '1/2 (la mitad)', '3/8'], correctIndex: 1 },
  { id: 'mat_12', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es el 50% de 360?', options: ['160', '170', '180', '190'], correctIndex: 2 },
  { id: 'mat_13', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuál es la raíz cuadrada exacta de 144?', options: ['11', '12', '13', '14'], correctIndex: 1 },
  { id: 'mat_14', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuántos lados iguales tiene un hexágono regular?', options: ['5 lados', '6 lados', '7 lados', '8 lados'], correctIndex: 1 },
  { id: 'mat_15', category: 'Matemáticas', icon: '🧮', color: '#2563EB', question: '¿Cuánto es 15 x 4?', options: ['45', '50', '60', '75'], correctIndex: 2 },
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function TriviaGameModal({
  isOpen,
  onClose,
  formatter,
  customerPhone = '',
  embedded = false,
  onPlayingChange,
}) {
  const userKey = useMemo(() => {
    const digits = String(customerPhone || '').replace(/\D/g, '');
    return digits || 'guest';
  }, [customerPhone]);

  const pointsStorageKey = `distric_club_points_${userKey}`;
  const seenStorageKey = `distric_seen_trivia_ids_${userKey}`;

  const [gameState, setGameState] = useState('lobby'); // 'lobby' | 'playing' | 'finished'
  const [totalClubPoints, setTotalClubPoints] = useState(0);
  const [activeQuestions, setActiveQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION);
  const [selectedOption, setSelectedOption] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [roundScore, setRoundScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  const nextTimeoutRef = useRef(null);

  useEffect(() => {
    try {
      const savedPts = Number(localStorage.getItem(pointsStorageKey) || 0);
      setTotalClubPoints(Number.isFinite(savedPts) && savedPts > 0 ? savedPts : 0);
    } catch {
      setTotalClubPoints(0);
    }
  }, [pointsStorageKey, isOpen]);

  useEffect(() => {
    onPlayingChange?.(gameState === 'playing');
  }, [gameState, onPlayingChange]);

  useEffect(() => () => {
    if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
  }, []);

  const finishRound = useCallback((finalCorrect, baseScore) => {
    const bonus = finalCorrect === QUESTIONS_PER_ROUND ? BONUS_ALL_CORRECT : 0;
    const earned = baseScore + bonus;
    setTotalClubPoints((prev) => {
      const updated = prev + earned;
      try {
        localStorage.setItem(pointsStorageKey, String(updated));
      } catch {}
      return updated;
    });
    setGameState('finished');
  }, [pointsStorageKey]);

  const scheduleNext = useCallback((nextCorrect, nextScore) => {
    if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
    nextTimeoutRef.current = setTimeout(() => {
      setQIndex((curIdx) => {
        if (curIdx < activeQuestions.length - 1) {
          setSecondsLeft(SECONDS_PER_QUESTION);
          setSelectedOption(null);
          setAnswered(false);
          return curIdx + 1;
        }
        finishRound(nextCorrect, nextScore);
        return curIdx;
      });
    }, 1250);
  }, [activeQuestions.length, finishRound]);

  // Temporizador de 10s cuando está jugando
  useEffect(() => {
    if (!isOpen || gameState !== 'playing' || answered || confirmExitOpen) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setAnswered(true);
          setSelectedOption(-1);
          scheduleNext(correctCount, roundScore);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, gameState, answered, confirmExitOpen, qIndex, correctCount, roundScore, scheduleNext]);

  const startNewRound = () => {
    let seenSet = new Set();
    try {
      const raw = JSON.parse(localStorage.getItem(seenStorageKey) || '[]');
      if (Array.isArray(raw)) seenSet = new Set(raw);
    } catch {}

    const targets = [
      { cat: 'Fútbol', count: 4 },
      { cat: 'Naturaleza', count: 4 },
      { cat: 'Religión', count: 4 },
      { cat: 'Matemáticas', count: 3 },
    ];

    const pickedAll = [];
    for (const { cat, count } of targets) {
      const pool = TRIVIA_BANK.filter((q) => q.category === cat);
      let available = pool.filter((q) => !seenSet.has(q.id));
      if (available.length < count) {
        pool.forEach((q) => seenSet.delete(q.id));
        available = [...pool];
      }
      const chosen = shuffleArray(available).slice(0, count);
      chosen.forEach((q) => seenSet.add(q.id));
      pickedAll.push(...chosen);
    }

    try {
      localStorage.setItem(seenStorageKey, JSON.stringify([...seenSet]));
    } catch {}

    setActiveQuestions(shuffleArray(pickedAll));
    setQIndex(0);
    setRoundScore(0);
    setCorrectCount(0);
    setSecondsLeft(SECONDS_PER_QUESTION);
    setSelectedOption(null);
    setAnswered(false);
    setConfirmExitOpen(false);
    setGameState('playing');
  };

  const handleSelectOption = (idx) => {
    if (answered) return;
    const currentQ = activeQuestions[qIndex];
    const isHit = currentQ && idx === currentQ.correctIndex;
    const nextScore = isHit ? roundScore + POINTS_PER_CORRECT : roundScore;
    const nextCorrect = isHit ? correctCount + 1 : correctCount;

    setSelectedOption(idx);
    setAnswered(true);
    setRoundScore(nextScore);
    setCorrectCount(nextCorrect);
    scheduleNext(nextCorrect, nextScore);
  };

  const handleBackRequest = () => {
    if (gameState === 'playing') {
      setConfirmExitOpen(true);
      return;
    }
    onClose?.();
  };

  if (!isOpen) return null;

  const currentQuestion = activeQuestions[qIndex] || null;

  return (
    <div
      className={embedded ? 'dm-pwa-embedded-tab' : 'mhs-fullscreen-modal'}
      role={embedded ? 'region' : 'dialog'}
      aria-modal={embedded ? undefined : 'true'}
      style={embedded ? { flex: 1, display: 'flex', flexDirection: 'column', background: 'transparent', paddingBottom: 96 } : undefined}
    >
      {/* Cabecera (solo en modo modal o cuando hay partida activa) */}
      {(!embedded || gameState === 'playing') && (
        <div
          style={{
            background: embedded ? 'transparent' : '#FFFFFF',
            padding: '11px 16px',
            borderBottom: embedded ? 'none' : '1px solid #E5E7EB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={handleBackRequest}
              style={{
                width: 35,
                height: 35,
                borderRadius: '50%',
                border: 'none',
                background: '#F3F4F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              aria-label="Volver"
            >
              <ArrowLeft size={18} color="#111827" />
            </button>
            <strong style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>
              🎮 Trivia Distric House
            </strong>
          </div>

          {gameState === 'playing' && (
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: '#FEF2F2',
                color: '#B30401',
                fontSize: 12,
                fontWeight: 900,
              }}
            >
              +{roundScore} Pts
            </span>
          )}
        </div>
      )}

      {/* 1. VISTA LOBBY */}
      {gameState === 'lobby' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px 28px' }}>
          {/* Tarjeta Distric Club */}
          <div
            style={{
              padding: 18,
              borderRadius: 22,
              background: 'linear-gradient(135deg, #B30401 0%, #800200 100%)',
              color: '#FFFFFF',
              boxShadow: '0 8px 20px rgba(179, 4, 1, 0.28)',
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Star size={28} fill="#FDE68A" color="#FDE68A" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: 6,
                      background: '#F59E0B',
                      color: '#000000',
                      fontSize: 9.5,
                      fontWeight: 900,
                      letterSpacing: 0.7,
                    }}
                  >
                    DISTRIC CLUB
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 800, color: 'rgba(255,255,255,0.75)', letterSpacing: 1 }}>
                    BENEFICIOS
                  </span>
                </div>
                <div style={{ fontSize: 27, fontWeight: 900, lineHeight: 1.1 }}>
                  {totalClubPoints} Pts
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#FEF3C7', marginTop: 2 }}>
                  Equivalen a {formatter.format(totalClubPoints)} COP
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: 12,
                padding: '8px 11px',
                borderRadius: 10,
                background: 'rgba(0,0,0,0.2)',
                fontSize: 11,
                lineHeight: 1.35,
              }}
            >
              ⭐ Regla Oficial: 1.000 Puntos = {formatter.format(1000)} COP. Responde con agilidad y acumula puntos en tu cuenta Distric Club.
            </div>
          </div>

          <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#4B5563', textAlign: 'center', lineHeight: 1.45 }}>
            Desafía tus conocimientos en 4 categorías: Fútbol, Matemáticas, Naturaleza y Religión. ¡Rondas dinámicas de 15 preguntas sin repetición!
          </p>

          <div style={{ fontSize: 13.5, fontWeight: 800, color: '#111827', marginBottom: 10 }}>
            Categorías de la Trivia:
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
            {CATEGORIES_META.map((cat) => (
              <div
                key={cat.title}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: cat.bg,
                  border: `1.2px solid ${cat.border}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                  <span style={{ fontSize: 18 }}>{cat.icon}</span>
                  <strong style={{ fontSize: 13, color: cat.color }}>{cat.title}</strong>
                </div>
                <div style={{ fontSize: 10.5, color: '#4B5563', lineHeight: 1.25 }}>{cat.desc}</div>
              </div>
            ))}
          </div>

          {/* Reglas */}
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: '#F9FAFB',
              border: '1px solid #E5E7EB',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              marginBottom: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: '#374151' }}>
              <Clock size={17} color="#DC2626" style={{ flexShrink: 0 }} />
              <span>10 segundos exactos para responder cada pregunta</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: '#374151' }}>
              <Shuffle size={17} color="#2563EB" style={{ flexShrink: 0 }} />
              <span>15 preguntas balanceadas sin repetición por partida</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: '#374151' }}>
              <Award size={17} color="#D97706" style={{ flexShrink: 0 }} />
              <span>Gana 10 pts por acierto + Bono de 50 pts por ronda perfecta</span>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewRound}
            style={{
              width: '100%',
              height: 52,
              borderRadius: 16,
              border: 'none',
              background: '#B30401',
              color: '#FFFFFF',
              fontSize: 14.5,
              fontWeight: 900,
              letterSpacing: 0.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(179, 4, 1, 0.3)',
            }}
          >
            <Play size={20} fill="#FFFFFF" />
            <span>¡EMPEZAR TRIVIA!</span>
          </button>
        </div>
      )}

      {/* 2. VISTA EN PARTIDA */}
      {gameState === 'playing' && currentQuestion && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px 24px', display: 'flex', flexDirection: 'column' }}>
          {/* Progreso + Reloj */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: '#4B5563' }}>
              Pregunta {qIndex + 1} de {activeQuestions.length}
            </span>
            <span
              style={{
                padding: '4px 11px',
                borderRadius: 999,
                background: secondsLeft <= 3 ? '#FEE2E2' : '#F3F4F6',
                color: secondsLeft <= 3 ? '#DC2626' : '#111827',
                fontSize: 13,
                fontWeight: 900,
              }}
            >
              ⏱ {secondsLeft}s
            </span>
          </div>

          {/* Barra de tiempo */}
          <div style={{ height: 6, borderRadius: 999, background: '#E5E7EB', overflow: 'hidden', marginBottom: 16 }}>
            <div
              style={{
                height: '100%',
                width: `${(secondsLeft / SECONDS_PER_QUESTION) * 100}%`,
                background: secondsLeft <= 3 ? '#DC2626' : '#B30401',
                transition: 'width 0.35s linear',
              }}
            />
          </div>

          {/* Categoría */}
          <div style={{ marginBottom: 12 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 11px',
                borderRadius: 999,
                background: `${currentQuestion.color}18`,
                color: currentQuestion.color,
                fontSize: 12,
                fontWeight: 900,
              }}
            >
              <span>{currentQuestion.icon}</span>
              <span>{currentQuestion.category}</span>
            </span>
          </div>

          {/* Pregunta */}
          <div
            style={{
              padding: '18px 16px',
              borderRadius: 20,
              background: '#F9FAFB',
              border: '1px solid #E5E7EB',
              fontSize: 16,
              fontWeight: 800,
              color: '#111827',
              lineHeight: 1.4,
              marginBottom: 16,
            }}
          >
            {currentQuestion.question}
          </div>

          {/* Opciones */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {currentQuestion.options.map((opt, idx) => {
              const isCorrectOpt = idx === currentQuestion.correctIndex;
              const isChosen = selectedOption === idx;

              let borderCol = '#E5E7EB';
              let bgCol = '#FFFFFF';
              let txtCol = '#111827';

              if (answered) {
                if (isCorrectOpt) {
                  borderCol = '#16A34A';
                  bgCol = '#DCFCE7';
                  txtCol = '#14532D';
                } else if (isChosen) {
                  borderCol = '#DC2626';
                  bgCol = '#FEE2E2';
                  txtCol = '#7F1D1D';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectOption(idx)}
                  style={{
                    width: '100%',
                    padding: '14px 15px',
                    borderRadius: 15,
                    border: `2px solid ${borderCol}`,
                    background: bgCol,
                    color: txtCol,
                    fontSize: 14,
                    fontWeight: 700,
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    cursor: answered ? 'default' : 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>{opt}</span>
                  {answered && isCorrectOpt && <span>✅</span>}
                  {answered && isChosen && !isCorrectOpt && <span>❌</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. VISTA FINALIZADA */}
      {gameState === 'finished' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: '50%',
              background: '#FEF3C7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <Trophy size={40} color="#D97706" />
          </div>

          <div style={{ fontSize: 22, fontWeight: 900, color: '#111827', marginBottom: 6 }}>
            {correctCount === QUESTIONS_PER_ROUND ? '¡RONDA PERFECTA!' : '¡Partida Completada!'}
          </div>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#4B5563' }}>
            Acertaste <strong>{correctCount} de {QUESTIONS_PER_ROUND}</strong> preguntas.
          </p>

          <div
            style={{
              width: '100%',
              padding: 18,
              borderRadius: 20,
              background: '#FEF2F2',
              border: '1.5px solid #FECACA',
              marginBottom: 20,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: '#6B7280' }}>PUNTOS GANADOS EN ESTA RONDA</div>
            <div style={{ fontSize: 30, fontWeight: 900, color: '#B30401', margin: '4px 0' }}>
              +{roundScore + (correctCount === QUESTIONS_PER_ROUND ? BONUS_ALL_CORRECT : 0)} Pts
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#374151' }}>
              Saldo acumulado Distric Club: <strong>{totalClubPoints} Pts</strong> ({formatter.format(totalClubPoints)})
            </div>
          </div>

          <button
            type="button"
            onClick={startNewRound}
            style={{
              width: '100%',
              height: 48,
              borderRadius: 15,
              border: 'none',
              background: '#B30401',
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              marginBottom: 10,
            }}
          >
            <RotateCcw size={17} />
            <span>Jugar otra ronda</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: '100%',
              height: 44,
              borderRadius: 14,
              border: '1px solid #D1D5DB',
              background: '#FFFFFF',
              color: '#374151',
              fontSize: 13.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Volver al menú
          </button>
        </div>
      )}

      {/* Confirmación de salida en partida activa */}
      {confirmExitOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10030,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 340,
              background: '#FFFFFF',
              borderRadius: 22,
              padding: 22,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#FEE2E2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px',
              }}
            >
              <AlertTriangle size={28} color="#B30401" />
            </div>
            <div style={{ fontSize: 17.5, fontWeight: 900, color: '#111827', marginBottom: 8 }}>
              ¿Deseas salir del juego?
            </div>
            <p style={{ margin: '0 0 18px', fontSize: 12.5, color: '#4B5563', lineHeight: 1.45 }}>
              Tienes una partida en curso (Pregunta {qIndex + 1} de {QUESTIONS_PER_ROUND}). Si sales ahora, los puntos de esta ronda no se acumularán.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 12,
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  color: '#374151',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Seguir jugando
              </button>
              <button
                type="button"
                onClick={() => {
                  if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
                  setConfirmExitOpen(false);
                  setGameState('lobby');
                  onClose?.();
                }}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 12,
                  border: 'none',
                  background: '#B30401',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
