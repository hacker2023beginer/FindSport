import * as React from 'react';
import { Input } from '@/components/ui/input';

type TemporalType = 'date' | 'datetime-local';

type NativeTemporalInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue' | 'onChange'
>;

interface TemporalInputProps extends NativeTemporalInputProps {
  /** Значение в формате YYYY-MM-DD или YYYY-MM-DDTHH:mm; пустая строка — не задано. */
  value: string;
  onChange: (value: string) => void;
}

/**
 * Нативное поле даты/даты-времени с календарём, но без потери ввода с клавиатуры.
 *
 * Chrome/Edge при посимвольном вводе в сегменты «мм / дд / гггг» временно отдают
 * пустое значение (или неполный год вроде 0002), пока дата не собрана целиком.
 * Управляемое поле в этот момент немедленно сбрасывалось бы к прежнему значению
 * из состояния/URL. Поэтому, пока поле в фокусе, DOM-значение не перезаписывается:
 * наружу передаются только полностью введённые значения (год >= 1900), а очистка
 * или незавершённый ввод фиксируются при потере фокуса.
 */
function TemporalInput({
  type,
  value,
  onChange,
  onFocus,
  onBlur,
  ...props
}: TemporalInputProps & { type: TemporalType }) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const focusedRef = React.useRef(false);
  const valueRef = React.useRef(value);
  const onChangeRef = React.useRef(onChange);
  valueRef.current = value;
  onChangeRef.current = onChange;

  React.useEffect(() => {
    const el = inputRef.current;
    if (el && !focusedRef.current && el.value !== (value || '')) {
      el.value = value || '';
    }
  }, [value]);

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    focusedRef.current = true;
    onFocus?.(event);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    // Пустое значение — промежуточное состояние сегментного ввода (либо очистка):
    // не трогаем состояние, чтобы React не перерисовал поле и не сбросил сегменты.
    if (!next) return;
    const year = Number(next.slice(0, 4));
    if (!Number.isFinite(year) || year < 1900) return;
    if (next !== valueRef.current) {
      onChangeRef.current(next);
    }
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    focusedRef.current = false;
    const el = inputRef.current;
    if (el) {
      const next = el.value || '';
      const year = Number(next.slice(0, 4));
      if (next && (!Number.isFinite(year) || year < 1900)) {
        // Незавершённый ввод: возвращаем последнее корректное значение.
        el.value = valueRef.current || '';
      } else if (next !== valueRef.current) {
        onChangeRef.current(next);
      }
    }
    onBlur?.(event);
  };

  return (
    <Input
      ref={inputRef}
      type={type}
      defaultValue={value || ''}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...props}
    />
  );
}

export function DateInput(props: TemporalInputProps) {
  return <TemporalInput {...props} type="date" />;
}

export function DateTimeInput(props: TemporalInputProps) {
  return <TemporalInput {...props} type="datetime-local" />;
}
