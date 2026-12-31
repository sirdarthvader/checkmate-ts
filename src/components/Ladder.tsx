import { Box, Chip, Stack, Typography } from '@mui/material';
import {
  Result,
  WINDOW,
  WINS_NEEDED,
  isCleared,
  recentResults,
} from '../ladder/progress';
import { RUNGS } from '../ladder/rungs';

const Ladder = ({ results }: { results: readonly Result[] }) => (
  <section>
    <Typography variant='h6' component='h2'>
      The ladder
    </Typography>
    <Typography color='text.secondary' gutterBottom>
      Win {WINS_NEEDED} of your last {WINDOW} games to clear a rung.
    </Typography>
    <Stack component='ol' spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
      {RUNGS.map(({ number, title, lesson, play }) => {
        const recent = recentResults(results, number)
          .map(({ won }) => (won ? 'won' : 'not won'))
          .join(', ');
        return (
          <Box
            key={number}
            component='li'
            sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
          >
            <Typography
              component='div'
              sx={{ flex: 1 }}
              color={play ? 'text.primary' : 'text.secondary'}
            >
              {number}. {title} ({lesson.toLowerCase()})
              {recent && (
                <Typography variant='body2' color='text.secondary'>
                  Last games: {recent}
                </Typography>
              )}
            </Typography>
            {isCleared(results, number) ? (
              <Chip size='small' color='success' label='Cleared' />
            ) : (
              <Chip
                size='small'
                color={play ? 'primary' : 'default'}
                variant={play ? 'filled' : 'outlined'}
                label={play ? 'Playing' : 'Not built yet'}
              />
            )}
          </Box>
        );
      })}
    </Stack>
  </section>
);

export default Ladder;
