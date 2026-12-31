import { Box, Typography } from '@mui/material';

interface MoveHistoryProps {
  /** Moves in standard notation, White's first. */
  moves: readonly string[];
}

const MoveHistory = ({ moves }: MoveHistoryProps) => {
  const turns = Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) =>
    moves.slice(2 * i, 2 * i + 2),
  );
  return (
    <div>
      <Typography variant='h6' component='h3' gutterBottom>
        Moves
      </Typography>
      {turns.length === 0 && (
        <Typography color='text.secondary'>No moves yet.</Typography>
      )}
      <Box
        component='ol'
        sx={{ m: 0, pl: 4, maxHeight: 280, overflowY: 'auto' }}
      >
        {turns.map((turn, index) => (
          <li key={index}>
            {turn.map((move, side) => (
              <Box
                key={side}
                component='span'
                sx={{ display: 'inline-block', width: 72 }}
              >
                {move}
              </Box>
            ))}
          </li>
        ))}
      </Box>
    </div>
  );
};

export default MoveHistory;
