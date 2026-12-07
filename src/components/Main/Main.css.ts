import { style } from '@vanilla-extract/css';
import {
  ScrollMargin,
  Space,
  tokens,
  typography,
} from '../../styles/variables.css';

export const title = style([
  typography.title1,
  {
    margin: `124px 0 ${Space * 3}px`,
  },
]);

export const sectionTitle = style([
  typography.title2,
  {
    margin: `${Space * 12}px 0 ${Space * 3}px`,
    scrollMarginTop: ScrollMargin,
    ':first-of-type': {
      marginTop: Space * 8,
    },
  },
]);

export const blockTitle = style([
  typography.title2,
  {
    display: 'flex',
    alignItems: 'baseline',
    gap: Space * 2,
    margin: `${Space * 12}px 0 0`,
    paddingTop: Space * 4,
    borderTop: `1px solid ${tokens.color.border}`,
    selectors: {
      'section:first-of-type > &': {
        marginTop: Space * 8,
        paddingTop: 0,
        borderTop: 0,
      },
    },
  },
]);

export const blockMeta = style([
  typography.subHead,
  {
    color: tokens.color.textSub,
  },
]);
