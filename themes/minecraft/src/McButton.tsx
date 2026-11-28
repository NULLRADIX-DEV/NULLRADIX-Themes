// Button with the Minecraft button texture (9-slice in theme.css), bitmap-font label and click sound
import type { ComponentProps } from 'react';
import { McText } from './BitmapText.js';
import { useSound } from './useSound.js';

export function McButton({ children, className, onClick, ...rest }: Omit<ComponentProps<'button'>, 'children'> & { children: string }) {
  const play = useSound();
  return (
    <button
      type="button"
      {...rest}
      className={`mc-button${className ? ` ${className}` : ''}`}
      onClick={(event) => {
        play('click');
        onClick?.(event);
      }}
    >
      <McText>{children}</McText>
    </button>
  );
}
