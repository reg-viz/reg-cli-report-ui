import React from 'react';
import type { AnchorScrollContextValue } from '../../context/AnchorScrollContext';
import { AnchorScrollContext } from '../../context/AnchorScrollContext';

type GridStyleProperty = {
  gap: number;
  minContentLength?: number;
};

type GridStyle = {
  gap: number;
  gridTemplateColumns: string;
  padding: 0;
  margin: 0;
  listStyle: 'none';
  display: 'grid';
  position: 'absolute';
  left: 0;
  right: 0;
};

type SK<T, K extends keyof T> = T[K] extends string ? K : never;

type Props<T, K extends keyof T> = {
  items: T[];
  itemKey: SK<T, K>;
  children: (props: { item: T; index: number }) => React.JSX.Element;
  gridOptions: GridStyleProperty | ({ media: string } & GridStyleProperty)[];
  cellHeight: number;
  /** Space kept above an item that `scrollTo` lands on, for what is fixed over the top of the page. */
  scrollMarginTop?: number;
};

type State = {
  isIntersecting: boolean;
  containerHeight: number;
  repeatLength: number;
  gridStyle: GridStyle;
  offsetIndex: number; // The first index of the cell displayed in viewport
  visibleItemsLength: number; // The number of cells to render
};

const createGridStyleObject = (opt: GridStyleProperty) => {
  return {
    padding: 0,
    margin: 0,
    listStyle: 'none',
    display: 'grid',
    position: 'absolute',
    left: 0,
    right: 0,
    gap: opt.gap,
    // A container narrower than one column (next to a wide sidebar) gets one narrower column
    // instead of a column that sticks out of it.
    gridTemplateColumns: opt.minContentLength
      ? `repeat(auto-fill, minmax(min(${opt.minContentLength}px, 100%), 1fr))`
      : 'repeat(1, 1fr)',
  } as const;
};

const prerenderRowsLength = 1;

/**
 * The first item at the top of the viewport, and how far the viewport top is into its row
 * (negative when the viewport top is above the grid).
 */
type ScrollAnchor = {
  index: number;
  rest: number;
};

export class VGrid<T, K extends keyof T> extends React.Component<
  Props<T, K>,
  State
> {
  static contextType = AnchorScrollContext;

  context!: AnchorScrollContextValue;
  containerRef = React.createRef<HTMLDivElement>();
  intersectionObserver?: IntersectionObserver;
  resizeObserver?: ResizeObserver;
  gridProperties: { media: MediaQueryList; prop: GridStyleProperty }[];
  previousContainerWidth?: number;

  state: State = {
    isIntersecting: false,
    offsetIndex: 0,
    repeatLength: 1,
    gridStyle: {
      padding: 0,
      margin: 0,
      listStyle: 'none',
      display: 'grid',
      position: 'absolute',
      left: 0,
      right: 0,
      gap: -1,
      gridTemplateColumns: '',
    },
    containerHeight: 0,
    // No cells before the width is known: `componentDidMount` reads the width, which forces the
    // style of everything mounted so far, and a filter result mounts up to eight grids at once.
    visibleItemsLength: 0,
  };

  constructor(props: Props<T, K>) {
    super(props);

    this.handleOnScroll = this.handleOnScroll.bind(this);
    this.handleOnHashChange = this.handleOnHashChange.bind(this);

    // Create pseudo CSS obj to emulate the media query such as:
    //
    // ```css
    // @media screen and (min-width: 320px) {
    //   ...
    // }
    // ```
    // The created pair MediaQueryList instance will be used to determine grid style properties
    //
    if (!Array.isArray(props.gridOptions)) {
      this.gridProperties = [
        {
          media: matchMedia('all'),
          prop: props.gridOptions,
        },
      ];
    } else {
      this.gridProperties = props.gridOptions
        .slice()
        .reverse()
        .map(({ media, ...rest }) => ({
          media: matchMedia(media),
          prop: rest,
        }));
    }
  }

  componentDidMount() {
    const containerElement = this.containerRef.current;
    if (!containerElement) return;

    // Using IntersectionObserver to prevent scrolling calculation when the entire container is out of viewport.
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries.length !== 1) return;
        const entry = entries[0];
        const { isIntersecting } = entry;
        if (this.state.isIntersecting !== isIntersecting) {
          this.setState({ isIntersecting });
          // `handleOnScroll` skips a grid while it is out of the viewport, so after a jump
          // straight into it (`g p`, a `#<id>` link) its cells would stay where it was left.
          if (isIntersecting) {
            this.updateCurrentOffsetIndex();
          }
        }
      },
      {
        threshold: 0,
      },
    );
    this.intersectionObserver.observe(containerElement);

    // Using ResizeObserver because we should update some grid properties(e.g. the num of cells per 1 row) when the container element is resized.
    this.resizeObserver = new ResizeObserver((entries) => {
      if (entries.length !== 1) return;
      const entry = entries[0];
      const {
        contentRect: { width },
      } = entry;
      if (this.previousContainerWidth !== width) {
        this.updateContainerState(width, this.findScrollAnchor());
      }
      this.previousContainerWidth = width;
    });
    this.resizeObserver.observe(containerElement);

    document.addEventListener('scroll', this.handleOnScroll, { passive: true });

    // Listen to URL hash and update scrolling position if it's changed.
    window.addEventListener('hashchange', this.handleOnHashChange);

    this.previousContainerWidth = containerElement.clientWidth;

    // Initialize grid information
    this.updateContainerState(containerElement.clientWidth);

    // For direct landing using URL with hash
    if (!this.context.consumed) {
      const hit = this.findOffsetIndexFromHash(this.context.hash);
      if (hit) {
        // Notify scrolling to the context because we should not check the hash after the scrolling.
        this.context.consume();
        setTimeout(() => this.scrollTo(hit.offsetIndex));
      }
    }
  }

  componentDidUpdate(prevProps: Props<T, K>) {
    if (!this.containerRef.current) return;
    if (
      this.props.items.length !== prevProps.items.length ||
      this.props.cellHeight !== prevProps.cellHeight
    ) {
      this.updateContainerState(this.containerRef.current.clientWidth);
    }
  }

  componentWillUnmount() {
    document.removeEventListener('scroll', this.handleOnScroll);
    window.removeEventListener('hashchange', this.handleOnHashChange);
    this.intersectionObserver && this.intersectionObserver.disconnect();
    this.resizeObserver && this.resizeObserver.disconnect();
  }

  private get scrollingElement() {
    return document.scrollingElement as HTMLElement;
  }

  private get rowHeightUnit() {
    const { cellHeight } = this.props;
    const {
      gridStyle: { gap },
    } = this.state;
    return cellHeight + gap;
  }

  // This function should be invoked when the container element is resized.
  // With `anchor`, the page scrolls so that the item at the top of the viewport stays there,
  // since a change in the number of columns moves every row below the first.
  private updateContainerState(containerWidth: number, anchor?: ScrollAnchor) {
    const { cellHeight } = this.props;
    const { gridStyle, repeatLength } = this.getGridDefinition(containerWidth);
    const rowHeight = cellHeight + gridStyle.gap;
    const allItemsCount = this.props.items.length;
    const containerHeight =
      Math.ceil(allItemsCount / repeatLength) * rowHeight - gridStyle.gap;
    const visibleItemsLength =
      (~~(innerHeight / (this.props.cellHeight + gridStyle.gap)) +
        2 +
        prerenderRowsLength) *
      repeatLength;
    this.setState(
      {
        containerHeight,
        repeatLength,
        visibleItemsLength,
        gridStyle,
      },
      anchor && (() => this.restoreScrollAnchor(anchor)),
    );

    requestAnimationFrame(() => this.updateCurrentOffsetIndex());
  }

  private getGridDefinition(containerWidth: number) {
    let matched: GridStyleProperty | undefined;
    this.gridProperties.some(({ media, prop }) => {
      matched = prop;
      return media.matches;
    });
    if (!matched) throw new Error('No matched media');

    const { gap, minContentLength } = matched;
    const repeatLength =
      (minContentLength &&
        ~~((containerWidth + gap) / (minContentLength + gap))) ||
      1;

    const gridStyle = createGridStyleObject(matched);

    return { gridStyle, repeatLength, gap };
  }

  private findScrollAnchor(): ScrollAnchor | undefined {
    const containerElement = this.containerRef.current;
    if (!containerElement) return;
    const { scrollTop } = this.scrollingElement;
    const deltaY = scrollTop - containerElement.offsetTop;
    if (deltaY >= this.state.containerHeight) return;
    if (deltaY < 0) {
      // A jump to the grid's heading (the element before it) or to its first row leaves the
      // viewport top just above the grid, in no grid; without this the grids above would move it.
      const { scrollMarginTop = 0 } = this.props;
      const heading = containerElement.previousElementSibling;
      const headingTop =
        heading instanceof HTMLElement
          ? heading.offsetTop
          : containerElement.offsetTop;
      if (scrollTop < headingTop - scrollMarginTop) return;
      return { index: 0, rest: deltaY };
    }
    const row = ~~(deltaY / this.rowHeightUnit);
    return {
      index: row * this.state.repeatLength,
      rest: deltaY - row * this.rowHeightUnit,
    };
  }

  // Runs after the commit that applies the new column count, when every grid above has its new
  // height, so `offsetTop` is already where this grid ends up.
  private restoreScrollAnchor({ index, rest }: ScrollAnchor) {
    const top = this.calculateClientOffsetTop(index) + rest;
    if (Math.abs(top - this.scrollingElement.scrollTop) >= 1) {
      scroll({ top });
    }
  }

  private findOffsetIndexFromHash(hash: string) {
    const { itemKey } = this.props;
    const targetName = hash.slice(1);
    const foundIndex = this.props.items.findIndex((item) => {
      const key = item[itemKey] as unknown as string;
      return key === targetName;
    });
    if (foundIndex === -1) return;
    return {
      offsetIndex: foundIndex,
    };
  }

  private handleOnHashChange({ newURL }: HashChangeEvent) {
    const { hash } = new URL(newURL);
    const hit = this.findOffsetIndexFromHash(hash);
    if (!hit) return;
    this.scrollTo(hit.offsetIndex);
  }

  private handleOnScroll() {
    if (!this.state.isIntersecting) return;
    this.updateCurrentOffsetIndex();
  }

  private scrollTo(offsetIndex: number) {
    const { scrollMarginTop = 0 } = this.props;
    const top = Math.max(
      0,
      this.calculateClientOffsetTop(offsetIndex) - scrollMarginTop,
    );
    const threshold = this.state.visibleItemsLength * this.rowHeightUnit * 1;
    const rafCb = () => {
      if (Math.abs(top - scrollY) <= threshold) {
        this.updateCurrentOffsetIndex();
        return;
      }
      requestAnimationFrame(rafCb);
    };
    requestAnimationFrame(rafCb);
    scroll({ top });
  }

  private updateCurrentOffsetIndex() {
    const containerElement = this.containerRef.current;
    if (!containerElement) return;
    const cot = containerElement.offsetTop;
    const sst = this.scrollingElement.scrollTop;
    const deltaY = sst - cot;
    // Above the grid by more than a row, the first row is the one to show, not the old one.
    const nextOffsetIndex =
      Math.max(0, ~~(deltaY / this.rowHeightUnit)) * this.state.repeatLength;
    if (this.state.offsetIndex !== nextOffsetIndex) {
      this.setState({ offsetIndex: nextOffsetIndex });
    }
  }

  private sliceVisibleItems() {
    const { offsetIndex, visibleItemsLength } = this.state;
    return this.props.items.slice(
      offsetIndex,
      visibleItemsLength + offsetIndex,
    );
  }

  private calculateInnerOffsetTop(offsetIndex: number) {
    const { repeatLength } = this.state;
    return ~~(offsetIndex / repeatLength) * this.rowHeightUnit;
  }

  private calculateClientOffsetTop(offsetIndex: number) {
    if (!this.containerRef.current) return 0;
    return (
      this.calculateInnerOffsetTop(offsetIndex) +
      this.containerRef.current.offsetTop
    );
  }

  render() {
    const { children, itemKey, cellHeight } = this.props;
    const { containerHeight } = this.state;
    const offsetTop = this.calculateInnerOffsetTop(this.state.offsetIndex);
    const containerStyle = {
      position: 'relative',
      height: containerHeight,
    } as const;
    const innerStyle = {
      ...this.state.gridStyle,
      top: offsetTop,
    };
    return (
      <div ref={this.containerRef} style={containerStyle}>
        <ul style={innerStyle}>
          {this.sliceVisibleItems().map((item, index) => (
            <li
              key={item[itemKey] as unknown as string}
              style={{ height: cellHeight }}
            >
              {children({ item, index })}
            </li>
          ))}
        </ul>
      </div>
    );
  }
}
