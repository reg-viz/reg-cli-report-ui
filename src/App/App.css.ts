import { style } from '@vanilla-extract/css';
import { Space, scrollBarGap, tokens } from '../styles/variables.css';

export const brand = style({
  position: 'absolute',
  top: Space * 3,
  right: Space * 3,
});

export const layout = style({
  display: 'flex',
  height: '100%',
  isolation: 'isolate',
});

// Takes the width the sidebar leaves, not the width of its own content (`flex-basis: auto`), which
// next to a wide sidebar would make the page wider than the window.
export const content = style({
  flex: '1 1 0',
  minWidth: 0,
});

export const help = style({
  position: 'fixed',
  right: `calc(${Space * 3}px + ${scrollBarGap})`,
  bottom: Space * 3,
  borderRadius: '50%',
  background: tokens.color.brandSecondary,
  boxShadow: tokens.shadow.lv2,
  zIndex: 10,
});
