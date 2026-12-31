import type { ReactNode } from 'react';
import { Box, Stack } from '@mui/material';

/** The row of buttons under a board. Greyed-out ones must show on blue. */
export const controls = {
  justifyContent: 'center',
  '& button': { minWidth: 44 },
  '& button.Mui-disabled': {
    color: 'rgba(255, 255, 255, 0.5)',
    bgcolor: 'rgba(255, 255, 255, 0.15)',
  },
};

/** A board on the blue field, with the words that go with it alongside. */
export const Screen = ({
  left,
  children,
}: {
  left: ReactNode;
  children: ReactNode;
}) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: {
        xs: 'minmax(0, 1fr)',
        md: 'minmax(0, 1.1fr) minmax(0, 1fr)',
      },
      minHeight: { md: 'calc(100dvh - 57px)' },
    }}
  >
    <Box
      sx={{
        bgcolor: 'primary.main',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        p: { xs: 1.5, md: 3 },
      }}
    >
      {/* Leave room below the board, so the controls stay in view. */}
      <Stack
        spacing={1.5}
        sx={{ width: '100%', maxWidth: 'max(300px, calc(100dvh - 260px))' }}
      >
        {left}
      </Stack>
    </Box>
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 680 }}>{children}</Box>
  </Box>
);
