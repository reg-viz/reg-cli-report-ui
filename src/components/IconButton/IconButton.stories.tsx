import type { Meta, StoryObj } from '@storybook/react-vite';
import React from 'react';
import { Color } from '../../styles/variables.css';
import { CloseIcon } from '../icons/CloseIcon';
import { HelpIcon } from '../icons/HelpIcon';
import { MoreIcon } from '../icons/MoreIcon';
import { IconButton } from './';

type Component = typeof IconButton;
type Story = StoryObj<Component>;

export default {
  component: IconButton,
} satisfies Meta<Component>;

export const Overview: Story = {
  render: () => (
    <>
      <IconButton aria-label="Open menu">
        <MoreIcon fill={Color.TEXT_SUB} />
      </IconButton>

      <IconButton aria-label="Close">
        <CloseIcon fill={Color.BRAND_PRIMARY} />
      </IconButton>

      <IconButton variant="dark" aria-label="Keyboard shortcuts">
        <HelpIcon fill={Color.TEXT_SUB} />
      </IconButton>
    </>
  ),
};
