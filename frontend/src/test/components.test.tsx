import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link, Route, Routes, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateInput, DateTimeInput } from '@/components/ui/date-input';
import { OptionalEnSection } from '@/components/ui/optional-en-section';
import { WorkingHoursEditor } from '@/components/ui/working-hours-editor';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { SportMultiSelect } from '@/components/ui/sport-multi-select';
import { CatalogCard } from '@/components/catalog/CatalogCard';
import type { CatalogItemResponse } from '@/types/api';

describe('DateInput', () => {
  it('keeps keyboard typing stable and commits only complete dates', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <DateInput value="2026-12-25" onChange={onChange} aria-label="Дата начала" />,
    );
    const input = screen.getByLabelText('Дата начала') as HTMLInputElement;
    expect(input.value).toBe('2026-12-25');

    fireEvent.focus(input);
    // Промежуточное пустое значение при посимвольном вводе не должно сбрасывать поле.
    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).not.toHaveBeenCalled();
    // Неполный год (0002 вместо 2026) тоже не коммитим.
    fireEvent.change(input, { target: { value: '0002-12-25' } });
    expect(onChange).not.toHaveBeenCalled();
    // Полная дата передаётся наружу.
    fireEvent.change(input, { target: { value: '2026-12-05' } });
    expect(onChange).toHaveBeenCalledWith('2026-12-05');

    rerender(<DateInput value="2026-12-05" onChange={onChange} aria-label="Дата начала" />);
    expect(input.value).toBe('2026-12-05');

    // Очистка поля фиксируется при потере фокуса.
    onChange.mockReset();
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('supports datetime-local fields without resetting partial input', () => {
    const onChange = vi.fn();
    render(<DateTimeInput value="2027-02-11T09:00" onChange={onChange} aria-label="Начало" />);
    const input = screen.getByLabelText('Начало') as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '2027-02-12T10:30' } });
    expect(onChange).toHaveBeenCalledWith('2027-02-12T10:30');
  });
});

describe('SportMultiSelect', () => {
  const sports = [
    { id: 1, code: 'running', name: 'Бег' },
    { id: 2, code: 'football', name: 'Футбол' },
    { id: 3, code: 'swimming', name: 'Плавание' },
  ];

  it('filters sports and toggles selection cleanly', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SportMultiSelect sports={sports} selected={[1]} onChange={onChange} placeholder="Поиск" />);

    expect(screen.getByLabelText('Remove Бег')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Поиск'), 'Фут');
    expect(screen.getByText('Футбол')).toBeInTheDocument();
    expect(screen.queryByText('Плавание')).not.toBeInTheDocument();

    await user.click(screen.getByText('Футбол'));
    expect(onChange).toHaveBeenCalledWith([1, 2]);
  });
});

describe('CatalogCard', () => {
  it('renders event card linking to /events/:id with price and seats', () => {
    const item: CatalogItemResponse = {
      objectType: 'EVENT',
      id: 42,
      title: 'Минский полумарафон',
      description: 'Главный городской забег',
      sports: ['Бег'],
      address: 'г. Минск, Минск',
      startsAt: '2026-09-12T09:00:00+03:00',
      endsAt: null,
      format: 'RACE',
      organizer: 'Клуб Старт',
      minPrice: 25,
      currency: 'BYN',
      ageMin: 16,
      ageMax: 70,
      freeSeats: 12,
      participantLimit: 50,
      imageUrl: null,
      publishedAt: '2026-06-01T10:00:00Z',
    };

    render(
      <MemoryRouter>
        <CatalogCard item={item} lang="RU" />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/events/42');
    expect(screen.getByText('Минский полумарафон')).toBeInTheDocument();
    expect(screen.getByText('25 BYN')).toBeInTheDocument();
  });
});

describe('Button', () => {
  it('renders cleanly with asChild Slot and Link child', () => {
    render(
      <MemoryRouter>
        <Button asChild variant="primary">
          <Link to="/catalog">Открыть каталог</Link>
        </Button>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Открыть каталог' });
    expect(link).toHaveAttribute('href', '/catalog');
  });
});

describe('Combobox', () => {
  const options = [
    { value: 'Минск', label: 'Минск', description: 'г. Минск' },
    { value: 'Гродно', label: 'Гродно', description: 'Гродненская область' },
    { value: 'Брест', label: 'Брест', description: 'Брестская область' },
  ];

  it('searches options, selects a match, clears, and supports custom entries', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <Combobox
        value=""
        onChange={onChange}
        options={options}
        placeholder="Выберите город"
        clearable
        searchable
        allowCustom
      />,
    );

    await user.click(screen.getByRole('combobox'));
    await user.type(screen.getByPlaceholderText('Выберите город'), 'Грод');
    await user.click(screen.getByRole('option', { name: /Гродно/ }));
    expect(onChange).toHaveBeenCalledWith('Гродно');

    await user.click(screen.getByRole('combobox'));
    await user.type(screen.getByPlaceholderText('Выберите город'), 'Ратомка');
    await user.click(screen.getByRole('option', { name: /Ратомка/ }));
    expect(onChange).toHaveBeenCalledWith('Ратомка');
  });
});

describe('WorkingHoursEditor & OptionalEnSection & ScrollToTop', () => {
  it('emits both RU and EN schedules when toggling a preset', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<WorkingHoursEditor ru="Пн–Пт 09:00–21:00" en="Mon–Fri 09:00–21:00" lang="RU" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: /По записи/ }));
    expect(onChange).toHaveBeenCalledWith({ ru: 'По предварительной записи', en: 'By appointment' });
  });

  it('collapses OptionalEnSection by default when empty', async () => {
    const user = userEvent.setup();
    render(
      <OptionalEnSection hasValue={false}>
        <input placeholder="English title" />
      </OptionalEnSection>,
    );

    expect(screen.queryByPlaceholderText('English title')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button'));
    expect(screen.getByPlaceholderText('English title')).toBeInTheDocument();
  });

  it('scrolls window to top when pathname changes', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.fn();
    window.scrollTo = scrollSpy;

    function NavButton() {
      const navigate = useNavigate();
      return <button onClick={() => navigate('/privacy')}>Go privacy</button>;
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<NavButton />} />
          <Route path="/privacy" element={<div>Privacy</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Go privacy' }));
    expect(scrollSpy).toHaveBeenLastCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });
});
