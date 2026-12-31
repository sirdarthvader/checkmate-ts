import { renderToStaticMarkup } from 'react-dom/server';
import MoveHistory from '../src/components/MoveHistory';

const rows = (moves: string[]) =>
  [
    ...renderToStaticMarkup(<MoveHistory moves={moves} />).matchAll(
      /<li>(.*?)<\/li>/g,
    ),
  ].map(([, row]) =>
    row.replace(/<style.*?<\/style>/g, '').match(/[^<>]+(?=<\/span>)/g),
  );

test('pairs each White move with the reply', () => {
  expect(rows(['e4', 'e5', 'Nf3'])).toEqual([['e4', 'e5'], ['Nf3']]);
});

test('says so when nothing has been played', () => {
  expect(renderToStaticMarkup(<MoveHistory moves={[]} />)).toContain(
    'No moves yet.',
  );
});
