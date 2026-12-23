import React, { useEffect, useRef, useState } from 'react';

/** Rideau aux quatre couleurs des réponses, joué à chaque nouvel écran. */
export const PhaseCurtain: React.FC<{ phase: string }> = ({ phase }) => {
  const previous = useRef(phase);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (previous.current === phase) return;
    previous.current = phase;
    // La fermeture et la révélation restent sur la même question : pas de rideau.
    if (!/(CLOSED|REVEALED)$/.test(phase)) setRun((n) => n + 1);
  }, [phase]);

  if (run === 0) return null;
  return (
    <div key={run} className="qb-curtain" aria-hidden="true">
      <i /><i /><i /><i />
    </div>
  );
};
