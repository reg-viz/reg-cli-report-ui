import { style } from '@vanilla-extract/css';
import { Space, tokens, typography } from '../../../../styles/variables.css';

// Status icon (16px) plus the gap, so that file names start where the subheading text starts.
const nameInset = Space * 2 + 16 + Space;

export const blockHeader = style([
  typography.body2,
  {
    display: 'flex',
    alignItems: 'baseline',
    margin: 0,
    padding: `${Space * 3}px ${Space * 2}px ${Space * 1}px`,
    color: tokens.color.textBase,
    fontWeight: 'bold',
    letterSpacing: '0.04em',
  },
]);

export const fuzzyHeader = style({
  marginTop: Space * 2,
  borderTop: `1px solid ${tokens.color.border}`,
  color: tokens.color.textSub,
});

export const meta = style([
  typography.subHead,
  {
    marginLeft: 'auto',
    color: tokens.color.textSub,
    fontWeight: 'normal',
  },
]);

export const group = style({
  margin: 0,
  padding: 0,
  listStyle: 'none',
});

export const subheading = style([
  typography.subHead,
  {
    display: 'flex',
    alignItems: 'center',
    gap: Space,
    margin: 0,
    padding: `${Space}px ${Space * 2}px ${Space * 0.5}px`,
    color: tokens.color.textSub,
    letterSpacing: '0.06em',
  },
]);

export const subheadingIcon = style({
  display: 'block',
  width: 16,
  height: 16,
  flex: 'none',
});

export const option = style([
  typography.body2,
  {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minHeight: 44,
    padding: `${Space * 0.5}px ${Space * 2}px ${Space * 0.5}px ${nameInset}px`,
    color: tokens.color.textBase,
    textDecoration: 'none',
    ':hover': {
      backgroundColor: tokens.color.hoverBlack,
    },
    ':focus-visible': {
      outline: 'none',
      backgroundColor: tokens.color.hoverBlack,
    },
  },
]);

export const highlighted = style({
  backgroundColor: tokens.color.hoverBlack,
  boxShadow: `inset 3px 0 0 ${tokens.color.textLink}`,
});

export const weak = style({
  color: tokens.color.textSub,
});

export const name = style({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const path = style([
  typography.body3,
  {
    overflow: 'hidden',
    color: tokens.color.textSub,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
]);

export const mark = style({
  borderRadius: 2,
  backgroundColor: '#ffe58a',
  color: 'inherit',
});

export const more = style([
  typography.body2,
  {
    display: 'block',
    width: '100%',
    minHeight: 44,
    padding: `0 ${Space * 2}px 0 ${nameInset}px`,
    border: 0,
    background: 'none',
    color: tokens.color.textLink,
    textAlign: 'left',
    cursor: 'pointer',
    ':hover': {
      textDecoration: 'underline',
    },
  },
]);

export const zero = style([
  typography.body2,
  {
    margin: 0,
    padding: `${Space * 0.5}px ${Space * 2}px ${Space}px ${nameInset}px`,
    color: tokens.color.textSub,
  },
]);

export const empty = style([
  typography.body2,
  {
    margin: 0,
    padding: Space * 2,
    color: tokens.color.textSub,
  },
]);
