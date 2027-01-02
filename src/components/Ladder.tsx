import { Box, Chip, Typography } from '@mui/material';
import {
  Result,
  WINDOW,
  WINS_NEEDED,
  isCleared,
  recentResults,
} from '../ladder/progress';
import { RUNGS } from '../ladder/rungs';

/** Drawn as a real ladder, so you start at the bottom. */
const Ladder = ({ results }: { results: readonly Result[] }) => (
  <section>
    <Typography variant='h5' component='h2'>
      The ladder
    </Typography>
    <Typography color='text.secondary' sx={{ mb: 2 }}>
      Start on the bottom rung. Win {WINS_NEEDED} of your last {WINDOW} games to
      clear it.
    </Typography>
    <Box
      component='ol'
      reversed
      sx={{
        listStyle: 'none',
        m: 0,
        py: 2,
        px: 0,
        maxWidth: 640,
        borderInline: '6px solid',
        borderColor: 'text.secondary',
      }}
    >
      {[...RUNGS].reverse().map(({ number, title, lesson, play }) => {
        const recent = recentResults(results, number)
          .map(({ won }) => (won ? 'won' : 'not won'))
          .join(', ');
        const cleared = isCleared(results, number);
        return (
          <Box
            key={number}
            component='li'
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              px: 2,
              py: 1.5,
              borderBottom: '6px solid',
              borderColor: play ? 'primary.main' : 'divider',
            }}
          >
            <Typography
              variant='h5'
              component='span'
              color={play ? 'primary.main' : 'text.secondary'}
            >
              {number}
            </Typography>
            <Box sx={{ flex: 1 }}>
              <Typography
                sx={{ fontWeight: 700 }}
                color={play ? 'text.primary' : 'text.secondary'}
              >
                {title}
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                {recent ? `Last games: ${recent}` : lesson}
              </Typography>
            </Box>
            <Chip
              size='small'
              color={cleared ? 'success' : play ? 'primary' : 'default'}
              variant={cleared || play ? 'filled' : 'outlined'}
              label={cleared ? 'Cleared' : play ? 'Playing' : 'Not built yet'}
            />
          </Box>
        );
      })}
    </Box>
  </section>
);

export default Ladder;
