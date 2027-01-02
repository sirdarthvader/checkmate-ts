import type { ReactNode } from 'react';
import { Box, Stack } from '@mui/material';

/** The row of buttons under a board. */
export const controls = {
  justifyContent: 'center',
  '& button': { minWidth: 44 },
};

/** A board on its own field, with the words that go with it alongside. */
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
      minHeight: { md: 'calc(100dvh - 56px)' },
    }}
  >
    <Box
      sx={{
        bgcolor: 'var(--stage)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        p: { xs: 1.5, md: 3 },
      }}
    >
      {/* Leave room below the board, so the controls stay in view. */}
      <Stack
        spacing={2}
        sx={{ width: '100%', maxWidth: 'max(300px, calc(100dvh - 270px))' }}
      >
        {left}
      </Stack>
    </Box>
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 680 }}>{children}</Box>
  </Box>
);
