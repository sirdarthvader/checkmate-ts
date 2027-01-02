import { useMemo, useState } from 'react';
import { Box, Button, Tab, Tabs, Typography } from '@mui/material';
import { parseFen } from '../../rules/fen';
import { BLACK, WHITE } from '../../rules/pieces';
import { PHASES, Phase, levelFor, noticeOn, phaseOf } from '../../review/tips';

interface PhaseGuideProps {
  /** The position on the board. The tips follow it. */
  fen: string;
  youAre: 'white' | 'black';
  rating?: number;
  /** What to say about your own play in a phase, if anything. */
  costliest?: Partial<Record<Phase, string>>;
  /** Makes you look for yourself before it points things out. */
  askFirst?: boolean;
}

/** What to think about in this part of the game, at your level. */
const PhaseGuide = ({
  fen,
  youAre,
  rating,
  costliest = {},
  askFirst = false,
}: PhaseGuideProps) => {
  const [chosen, setChosen] = useState<{ fen: string; phase: Phase }>();
  const [revealed, setRevealed] = useState<string>();
  const { now, facts } = useMemo(() => {
    const position = parseFen(fen);
    return {
      now: phaseOf(position),
      facts: noticeOn(position, youAre === 'white' ? WHITE : BLACK),
    };
  }, [fen, youAre]);
  // A phase you clicked on stays until the board changes.
  const phase = chosen?.fen === fen ? chosen.phase : now;
  const level = levelFor(rating);
  const showFacts = !askFirst || revealed === fen;

  return (
    <Box
      component='section'
      aria-label='Tips for each part of the game'
      sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 2 }}
    >
      <Tabs
        value={phase}
        onChange={(_event, next: Phase) => setChosen({ fen, phase: next })}
        sx={{
          minHeight: 36,
          mb: 1.5,
          '& .MuiTab-root': { minHeight: 36, px: 1.5, py: 0.5 },
        }}
      >
        {(Object.keys(PHASES) as Phase[]).map((key) => (
          <Tab key={key} value={key} label={PHASES[key]} />
        ))}
      </Tabs>
      {costliest[phase] && (
        <Typography sx={{ fontWeight: 700, mb: 1 }}>
          {costliest[phase]}
        </Typography>
      )}
      <Box component='ul' sx={{ m: 0, pl: 2.5, '& li + li': { mt: 0.5 } }}>
        {level.tips[phase].map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </Box>
      {phase === now && facts.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          {showFacts ? (
            <>
              <Typography sx={{ fontWeight: 700 }}>On this board</Typography>
              <Box component='ul' sx={{ m: 0, pl: 2.5 }}>
                {facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </Box>
            </>
          ) : (
            <Button
              size='small'
              variant='outlined'
              onClick={() => setRevealed(fen)}
            >
              What should I notice here?
            </Button>
          )}
        </Box>
      )}
      <Typography variant='body2' color='text.secondary' sx={{ mt: 1.5 }}>
        {rating === undefined
          ? 'These are the basics, as your rating isn’t known yet.'
          : `Chosen for your rating of ${rating}.`}
      </Typography>
    </Box>
  );
};

export default PhaseGuide;
