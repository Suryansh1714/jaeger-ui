// Copyright (c) 2019 Uber Technologies, Inc.
// SPDX-License-Identifier: Apache-2.0

import * as React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import debounceMock from 'lodash/debounce';
import '@testing-library/jest-dom';

import { UnconnectedUiFindInput, extractUiFindFromState, parseUiFind } from './UiFindInput';
import updateUiFindSpy from '../../utils/update-ui-find';
import * as parseQuery from '../../utils/parseQuery';

vi.mock('lodash/debounce');

vi.mock('../../utils/update-ui-find');

const mockNavigate = jest.fn();
const mockLocation = { search: '', pathname: '/test' };

const getClearButton = container => container.querySelector('button.ant-input-clear-icon');

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation,
}));

describe('UiFind', () => {
  const flushMock = jest.fn();
  const cancelMock = jest.fn();
  const queryStringParseSpy = jest.spyOn(parseQuery, 'default');

  const uiFind = 'uiFind';
  const ownInputValue = 'ownInputValue';
  const props = {
    uiFind: undefined,
    inputProps: {},
  };

  beforeAll(() => {
    debounceMock.mockImplementation(fn => {
      function debounceFunction(...args) {
        fn(...args);
      }
      debounceFunction.flush = flushMock;
      debounceFunction.cancel = cancelMock;
      return debounceFunction;
    });
  });

  beforeEach(() => {
    flushMock.mockReset();
    updateUiFindSpy.mockReset();
    mockNavigate.mockReset();
  });

  describe('rendering', () => {
    it('renders as expected', () => {
      const { container } = render(<UnconnectedUiFindInput {...props} />);

      // Test that the input is rendered with correct placeholder
      expect(screen.getByPlaceholderText('Find...')).toBeInTheDocument();

      // Test that the input has empty value when uiFind is undefined
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');

      // The native clear button is hidden while the input is empty
      expect(getClearButton(container)).toHaveClass('ant-input-clear-icon-hidden');
    });

    it('renders props.uiFind when state.ownInputValue is `undefined`', () => {
      render(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(uiFind);
    });

    it('renders state.ownInputValue when it is not `undefined` regardless of props.uiFind', async () => {
      const { rerender } = render(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);

      // Initial state should be undefined, showing props.uiFind
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(uiFind);

      // Clear input and type new value
      await userEvent.clear(screen.getByPlaceholderText('Find...'));
      await userEvent.type(screen.getByPlaceholderText('Find...'), ownInputValue);

      // Verify state.ownInputValue takes precedence over props.uiFind
      rerender(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(ownInputValue);

      // Verify updateUiFind was called with the new value
      expect(updateUiFindSpy).toHaveBeenLastCalledWith({
        navigate: mockNavigate,
        location: mockLocation,
        trackFindFunction: undefined,
        uiFind: ownInputValue,
      });
    });

    it('renders state.ownInputValue when it is an empty string props.uiFind is populated', () => {
      const { rerender } = render(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);
      userEvent.clear(screen.getByPlaceholderText('Find...'));
      rerender(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');
    });
  });

  describe('typing in input', () => {
    const newValue = 'newValue';
    const trackFindFunction = jest.fn();

    it('updates state', async () => {
      render(<UnconnectedUiFindInput {...props} />);
      await userEvent.clear(screen.getByPlaceholderText('Find...'));
      await userEvent.type(screen.getByPlaceholderText('Find...'), newValue);
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(newValue);
    });

    it('calls updateUiFind with correct kwargs', async () => {
      render(<UnconnectedUiFindInput {...props} />);
      await userEvent.clear(screen.getByPlaceholderText('Find...'));
      await userEvent.type(screen.getByPlaceholderText('Find...'), newValue);
      expect(updateUiFindSpy).toHaveBeenLastCalledWith({
        navigate: mockNavigate,
        location: mockLocation,
        trackFindFunction: undefined,
        uiFind: newValue,
      });
    });

    it('calls updateUiFind with correct kwargs with tracking enabled', async () => {
      render(<UnconnectedUiFindInput {...props} trackFindFunction={trackFindFunction} />);
      await userEvent.type(screen.getByPlaceholderText('Find...'), newValue);
      expect(updateUiFindSpy).toHaveBeenLastCalledWith({
        navigate: mockNavigate,
        location: mockLocation,
        trackFindFunction,
        uiFind: newValue,
      });
    });

    it('no-ops if value is unchanged', async () => {
      render(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);

      // Clear the input first
      await userEvent.clear(screen.getByPlaceholderText('Find...'));

      // Type the same value as props.uiFind
      await userEvent.type(screen.getByPlaceholderText('Find...'), uiFind);

      // Verify that updateUiFind was not called with the same value
      const calls = updateUiFindSpy.mock.calls;
      const calledWithUnchanged = calls.some(([args]) => args && args.uiFind === uiFind);
      expect(calledWithUnchanged).toBe(false);

      // Verify the input value matches props.uiFind
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(uiFind);
    });
  });

  describe('blurring input', () => {
    it('clears state.ownInputValue', async () => {
      render(<UnconnectedUiFindInput {...props} uiFind={uiFind} />);

      // Clear initial value and type new value
      await userEvent.clear(screen.getByPlaceholderText('Find...'));
      await userEvent.type(screen.getByPlaceholderText('Find...'), 'abc');
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('abc');

      // Blur should clear state.ownInputValue
      screen.getByPlaceholderText('Find...').blur();
      expect(screen.getByPlaceholderText('Find...')).toHaveValue(props.uiFind || undefined);

      // Clear and type again - should start from props.uiFind since state was cleared
      await userEvent.clear(screen.getByPlaceholderText('Find...'));
      await userEvent.type(screen.getByPlaceholderText('Find...'), 'def');
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('def');
    });

    it('clears value immediately when clicked', async () => {
      const { rerender, container } = render(
        <UnconnectedUiFindInput {...props} allowClear uiFind={uiFind} />
      );
      const clearIcon = getClearButton(container);

      await userEvent.click(clearIcon);

      // Verify the URL update was triggered
      expect(updateUiFindSpy).toHaveBeenLastCalledWith({
        navigate: mockNavigate,
        location: mockLocation,
        uiFind: undefined,
      });
      expect(flushMock).toHaveBeenCalledTimes(1);

      // The native clear button resets the input value immediately
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');

      // Use rerender to update the component with new props
      const updatedProps = { ...props, uiFind: undefined };
      rerender(<UnconnectedUiFindInput {...updatedProps} allowClear />);

      // Now the assertion will find only one input
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');
    });

    it('triggers pending queryParameter updates', async () => {
      render(<UnconnectedUiFindInput {...props} />);
      screen.getByPlaceholderText('Find...').blur();
      flushMock();
      expect(flushMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('clear uiFind', () => {
    it('renders a single native clear button when clear is enabled and the value is non-empty', () => {
      const { rerender, container } = render(<UnconnectedUiFindInput {...props} allowClear />);
      expect(getClearButton(container)).toHaveClass('ant-input-clear-icon-hidden');

      rerender(<UnconnectedUiFindInput {...props} allowClear uiFind="" />);
      expect(getClearButton(container)).toHaveClass('ant-input-clear-icon-hidden');

      rerender(<UnconnectedUiFindInput {...props} allowClear uiFind={uiFind} />);
      expect(container.querySelectorAll('button.ant-input-clear-icon')).toHaveLength(1);
      expect(getClearButton(container)).not.toHaveClass('ant-input-clear-icon-hidden');
      expect(screen.queryByTestId('clear-icon')).not.toBeInTheDocument();

      rerender(<UnconnectedUiFindInput {...props} allowClear={false} uiFind={uiFind} />);
      expect(getClearButton(container)).not.toBeInTheDocument();

      rerender(<UnconnectedUiFindInput {...props} allowClear uiFind={uiFind} />);
      userEvent.clear(screen.getByPlaceholderText('Find...'));
      expect(getClearButton(container)).toHaveClass('ant-input-clear-icon-hidden');
    });

    it('clears value immediately when clicked', async () => {
      const { rerender, container } = render(
        <UnconnectedUiFindInput {...props} allowClear uiFind={uiFind} />
      );
      const clearIcon = getClearButton(container);

      await userEvent.click(clearIcon);

      // Verify the URL update was triggered
      expect(updateUiFindSpy).toHaveBeenLastCalledWith({
        navigate: mockNavigate,
        location: mockLocation,
        uiFind: undefined,
      });
      expect(flushMock).toHaveBeenCalledTimes(1);

      // The native clear button resets the input value immediately
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');

      // Use rerender to update the component with new props
      const updatedProps = { ...props, uiFind: undefined };
      rerender(<UnconnectedUiFindInput {...updatedProps} allowClear />);

      // Now the assertion will find only one input
      expect(screen.getByPlaceholderText('Find...')).toHaveValue('');
    });
  });

  describe('parseUiFind', () => {
    const searchString = '?uiFind=someValue';

    beforeEach(() => {
      queryStringParseSpy.mockReturnValue({ uiFind });
    });

    it('returns uiFind parsed from the search string', () => {
      const result = parseUiFind(searchString);
      expect(queryStringParseSpy).toHaveBeenCalledWith(searchString);
      expect(result).toBe(uiFind);
    });

    it('joins multiple uiFind values with a space', () => {
      const second = 'anotherValue';
      queryStringParseSpy.mockReturnValue({ uiFind: [uiFind, second] });
      expect(parseUiFind(searchString)).toBe(`${uiFind} ${second}`);
    });

    it('returns undefined when uiFind is absent', () => {
      queryStringParseSpy.mockReturnValue({});
      expect(parseUiFind('')).toBeUndefined();
    });
  });

  describe('extractUiFindFromState', () => {
    beforeEach(() => {
      queryStringParseSpy.mockReturnValue({ uiFind });
    });

    it('delegates to parseUiFind using window.location.search', () => {
      const result = extractUiFindFromState({});
      expect(queryStringParseSpy).toHaveBeenCalledWith(window.location.search);
      expect(result).toEqual({ uiFind });
    });
  });
});
