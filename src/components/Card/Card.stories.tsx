import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { createRegEntity } from '../../mocks';
import { Card } from './';

const defaultEntity = createRegEntity({
  id: 'id',
  variant: 'changed',
  name: 'filename.png',
  diff: 'https://via.placeholder.com/700x400?text=diff',
  before: 'https://via.placeholder.com/700x400?text=before',
  after: 'https://via.placeholder.com/700x400?text=after',
});

type Component = typeof Card;
type Story = StoryObj<Component>;

export default {
  component: Card,
  args: {
    href: '?id=storybook',
    entity: defaultEntity,
    menus: [],
    onCopy: action('onCopy'),
    onCopyError: action('onCopyError'),
  },
} satisfies Meta<Component>;

export const Overview: Story = {};

export const WithLongName: Story = {
  args: {
    entity: {
      ...defaultEntity,
      name: 'abcdef'.repeat(20),
    },
  },
};

export const WithNew: Story = {
  args: {
    entity: {
      ...defaultEntity,
      variant: 'new',
    },
  },
};

export const WithDeleted: Story = {
  args: {
    entity: {
      ...defaultEntity,
      variant: 'deleted',
    },
  },
};

export const WithPassed: Story = {
  args: {
    entity: {
      ...defaultEntity,
      variant: 'passed',
    },
  },
};
