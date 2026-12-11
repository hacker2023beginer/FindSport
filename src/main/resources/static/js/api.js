/*
 * Клиент API FindSport для форм веб-интерфейса.
 * Сессия — cookie JSESSIONID; CSRF-токен берется из cookie XSRF-TOKEN и передается в X-XSRF-TOKEN (ТЗ п. 4.13.5).
 * Ошибки — RFC 7807; ошибки полей (422) показываются у соответствующих полей формы.
 */
const FindSport = (() => {
    function csrfToken() {
        const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }

    async function ensureCsrf() {
        if (!csrfToken()) {
            await fetch('/api/v1/regions', {credentials: 'same-origin'});
        }
    }

    async function request(method, url, body) {
        const headers = {'Accept': 'application/json'};
        // Язык интерфейса определяет язык ответа API (ТЗ п. 4.1.6, 5.8).
        headers['Accept-Language'] = currentLanguage() === 'EN' ? 'en-US,en;q=0.9' : 'ru-RU,ru;q=0.9';
        if (method !== 'GET') {
            await ensureCsrf();
            headers['X-XSRF-TOKEN'] = csrfToken();
        }
        const multipart = body instanceof FormData;
        if (body !== undefined && !multipart) {
            headers['Content-Type'] = 'application/json';
        }
        const response = await fetch(url, {
            method, headers, credentials: 'same-origin',
            body: body === undefined || multipart ? body : JSON.stringify(body)
        });
        const text = await response.text();
        const data = text ? JSON.parse(text) : null;
        if (!response.ok) {
            const error = new Error((data && data.detail) || 'Не удалось выполнить запрос');
            error.status = response.status;
            error.problem = data || {};
            throw error;
        }
        return data;
    }

    function param(name) {
        return new URLSearchParams(window.location.search).get(name);
    }

    function show(element, text, kind) {
        element.textContent = text;
        element.className = 'alert alert-' + kind;
    }

    function hide(element) {
        element.className = 'alert hidden';
        element.textContent = '';
    }

    function clearFieldErrors(form) {
        form.querySelectorAll('.field-error').forEach(node => node.remove());
        form.querySelectorAll('[aria-invalid]').forEach(node => node.removeAttribute('aria-invalid'));
    }

    /** Показывает ошибку: у полей (422) или общим сообщением. */
    function showError(form, alertBox, error) {
        clearFieldErrors(form);
        const fieldErrors = (error.problem && error.problem.errors) || [];
        let shownAtFields = false;
        fieldErrors.forEach(({field, message}) => {
            const input = form.querySelector(`[name="${field}"]`)
                || form.querySelector(`[data-error-for="${field}"]`);
            if (!input) {
                return;
            }
            shownAtFields = true;
            input.setAttribute('aria-invalid', 'true');
            const note = document.createElement('div');
            note.className = 'field-error';
            note.textContent = message;
            (input.closest('.field, .check') || input).appendChild(note);
        });
        if (!shownAtFields || fieldErrors.length === 0) {
            show(alertBox, error.message, 'error');
        } else {
            hide(alertBox);
        }
    }

    /** Связывает форму с обработчиком: блокировка кнопки на время запроса, вывод ошибок. */
    function bindForm(form, alertBox, handler) {
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const button = form.querySelector('[type=submit]');
            button.disabled = true;
            hide(alertBox);
            clearFieldErrors(form);
            try {
                await handler(new FormData(form));
            } catch (error) {
                showError(form, alertBox, error);
            } finally {
                button.disabled = false;
            }
        });
    }

    /** Элементы SVG создаются в своем пространстве имен — иначе браузер их не рисует. */
    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
    const SVG_TAGS = new Set(['svg', 'path', 'g', 'circle', 'text', 'rect', 'line', 'polygon', 'polyline', 'ellipse']);

    /** Элемент DOM без innerHTML: пользовательские данные выводятся только как текст (ТЗ п. 4.13.5). */
    function el(tag, attrs, ...children) {
        const node = SVG_TAGS.has(tag)
            ? document.createElementNS(SVG_NAMESPACE, tag)
            : document.createElement(tag);
        Object.entries(attrs || {}).forEach(([key, value]) => {
            if (value === null || value === undefined || value === false) {
                return;
            }
            if (key.startsWith('on')) {
                node.addEventListener(key.slice(2), value);
            } else if (key === 'className' || key === 'textContent') {
                // У элементов SVG className — только для чтения, поэтому задаем класс через атрибут.
                if (key === 'className') {
                    node.setAttribute('class', value);
                } else {
                    node[key] = value;
                }
            } else {
                node.setAttribute(key, value === true ? '' : value);
            }
        });
        children.flat().forEach(child => {
            if (child !== null && child !== undefined && child !== false) {
                node.append(child instanceof Node ? child : String(child));
            }
        });
        return node;
    }

    const ZONE = 'Europe/Minsk';

    /** Дата и время в часовом поясе Беларуси (ТЗ п. 4.2.17). */
    function dateTime(iso) {
        return iso ? new Date(iso).toLocaleString('ru-RU', {timeZone: ZONE, day: '2-digit', month: '2-digit',
            year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—';
    }

    /** ISO-момент → значение поля datetime-local по минскому времени. */
    function toLocalInput(iso) {
        return iso ? new Date(iso).toLocaleString('sv-SE', {timeZone: ZONE}).replace(' ', 'T').slice(0, 16) : '';
    }

    /** Значение datetime-local → ISO со смещением Минска (UTC+3, без перехода на летнее время). */
    function fromLocalInput(value) {
        return value ? value + ':00+03:00' : null;
    }

    /** Подписи статусов карточки; REJECTED показывается автору как «Требует доработки» (решение PM). */
    const STATUS_BADGES = {DRAFT: '', ON_MODERATION: 'badge-amber', PUBLISHED: 'badge-green', REJECTED: 'badge-red',
        ARCHIVED: ''};

    function statusBadge(status, label) {
        return el('span', {className: 'badge ' + (STATUS_BADGES[status] || '')}, label || status);
    }

    /** Все параметры текущего URL (ТЗ п. 4.7.9 — параметры поиска отражаются в URL). */
    function params() {
        return new URLSearchParams(window.location.search);
    }

    /**
     * Сборка URL каталога из состояния фильтров: пустые значения в адрес не попадают,
     * поэтому ссылку можно передать другому пользователю (п. 4.7.9).
     */
    function catalogUrl(state) {
        const query = new URLSearchParams();
        Object.entries(state).forEach(([key, value]) => {
            if (value === null || value === undefined || value === '') {
                return;
            }
            // Признак «включено» попадает в URL как true; выключенные не передаются вовсе.
            if (value === true) {
                query.set(key, 'true');
                return;
            }
            if (value === false) {
                return;
            }
            if (key === 'page' && !value) {
                return;
            }
            if (Array.isArray(value)) {
                value.forEach(item => query.append(key, item));
                return;
            }
            query.set(key, value);
        });
        const suffix = query.toString();
        return '/catalog.html' + (suffix ? '?' + suffix : '');
    }

    /** Значение параметра из URL с безопасным приведением к числу. */
    function numberParam(name) {
        const value = params().get(name);
        return value === null || value === '' ? null : Number(value);
    }

    // ---------- Язык интерфейса (ТЗ п. 4.1.6, 5.8) ----------
    // Выбранный язык сохраняется в браузере, отправляется в API заголовком Accept-Language
    // и подставляется в подписи элементов с атрибутом data-i18n.
    const STORAGE_KEY = 'findsport.lang';

    const DICTIONARY = {
        RU: {
            'nav.home': 'Главная',
            'nav.catalog': 'Каталог',
            'nav.map': 'Карта',
            'nav.account': 'Кабинет',
            'nav.login': 'Войти',
            'nav.logout': 'Выйти',
            'nav.register': 'Регистрация',
            'lang.switch': 'English',
            'footer.about': 'О платформе',
            'footer.contacts': 'Контакты',
            'footer.help': 'Помощь',
            'footer.privacy': 'Политика обработки персональных данных',
            'footer.terms': 'Пользовательское соглашение',
            'footer.rules': 'Правила публикации',
            'catalog.title': 'Каталог',
            'catalog.filters': 'Фильтры',
            'catalog.found': 'Найдено',
            'map.title': 'Карта мероприятий',
            'index.hero': 'Найдите своё мероприятие',
            'index.nearest': 'Ближайшие мероприятия',
            'event.participation': 'Участие',
            'event.reviews': 'Отзывы'
        },
        EN: {
            'nav.home': 'Home',
            'nav.catalog': 'Catalog',
            'nav.map': 'Map',
            'nav.account': 'Account',
            'nav.login': 'Sign in',
            'nav.logout': 'Sign out',
            'nav.register': 'Registration',
            'lang.switch': 'Русский',
            'footer.about': 'About the platform',
            'footer.contacts': 'Contacts',
            'footer.help': 'Help',
            'footer.privacy': 'Personal data policy',
            'footer.terms': 'User agreement',
            'footer.rules': 'Publishing rules',
            'catalog.title': 'Catalog',
            'catalog.filters': 'Filters',
            'catalog.found': 'Found',
            'map.title': 'Event map',
            'index.hero': 'Find your event',
            'index.nearest': 'Nearest events',
            'event.participation': 'Participation',
            'event.reviews': 'Reviews'
        }
    };

    function currentLanguage() {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        return stored === 'EN' ? 'EN' : 'RU';
    }

    /** Подпись по ключу словаря. */
    function t(key) {
        const dictionary = DICTIONARY[currentLanguage()];
        return dictionary[key] || DICTIONARY.RU[key] || key;
    }

    /** Переключение языка: подписи, заголовок страницы и язык запросов к API. */
    function setLanguage(language) {
        window.localStorage.setItem(STORAGE_KEY, language);
        document.documentElement.lang = language === 'EN' ? 'en' : 'ru';
        applyTranslations();
        renderLanguageSwitch();
    }

    /** Подстановка подписей в элементы с атрибутом data-i18n. */
    function applyTranslations(root) {
        (root || document).querySelectorAll('[data-i18n]').forEach(node => {
            node.textContent = t(node.dataset.i18n);
        });
    }

    /** Переключатель языка в верхнем меню. */
    function renderLanguageSwitch() {
        let nav = document.querySelector('.topbar-inner nav');
        if (!nav) {
            // На страницах без меню (вход, регистрация) переключатель добавляется в шапку.
            const bar = document.querySelector('.topbar-inner');
            if (!bar) {
                return;
            }
            nav = document.createElement('nav');
            bar.append(nav);
        }
        let button = document.getElementById('language-switch');
        if (!button) {
            button = document.createElement('button');
            button.id = 'language-switch';
            button.type = 'button';
            button.className = 'link';
            button.addEventListener('click', () => {
                setLanguage(currentLanguage() === 'RU' ? 'EN' : 'RU');
            });
            nav.append(button);
        }
        button.textContent = t('lang.switch');
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.lang = currentLanguage() === 'EN' ? 'en' : 'ru';
        applyTranslations();
        renderLanguageSwitch();
    });

    return {
        get: url => request('GET', url),
        post: (url, body) => request('POST', url, body),
        put: (url, body) => request('PUT', url, body),
        del: url => request('DELETE', url),
        upload: (url, formData) => request('POST', url, formData),
        param, params, catalogUrl, numberParam, show, hide, bindForm, showError, el, dateTime, toLocalInput,
        fromLocalInput, statusBadge, t, setLanguage, currentLanguage, applyTranslations
    };
})();
