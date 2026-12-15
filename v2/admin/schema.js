/* Разделы админки: какие поля у какой записи. Меняя этот файл, можно добавить поле в форму. */
window.ADMIN_SCHEMA = (() => {
  const DAYS = [[1, 'Понедельник'], [2, 'Вторник'], [3, 'Среда'], [4, 'Четверг'], [5, 'Пятница'], [6, 'Суббота'], [7, 'Воскресенье']];
  const DSHORT = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const FORMAT = [['in', 'Очно'], ['online', 'Онлайн'], ['hybrid', 'Очно и онлайн']];
  const today = () => new Intl.DateTimeFormat('ru-RU', {timeZone: 'Asia/Vladivostok'}).format(new Date());
  const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

  return {
    DAYS, DSHORT, FORMAT,
    sections: [
      {
        id: 'news', group: 'Сайт', title: 'Новости и события', file: 'news', path: null, addTop: true,
        hint: 'Если указать дату события, запись сама появится в календаре, на главной и в архиве новостей.',
        itemTitle: r => r.t || 'Без заголовка',
        itemMeta: r => (r.eventDate ? 'Событие ' + r.eventDate + (r.eventEnd ? '–' + r.eventEnd : '') : 'Новость ' + (r.d || '')) + (r.img ? ' · с фото' : ''),
        newItem: () => ({d: today(), publishedDate: today(), t: '', p: '', body: [], eventDate: null, eventEnd: null, eventDates: [], u: '#home-events', source: 'ПКСО АА Приморья'}),
        fields: [
          {key: 't', label: 'Заголовок', type: 'text', required: true},
          {key: 'd', label: 'Дата публикации', type: 'date-ru', required: true},
          {key: 'eventDate', label: 'Дата события (для календаря)', type: 'date-ru', help: 'С этой датой запись появится в календаре событий, в том числе прошедшая. Пусто — просто новость, в календаре её не будет.'},
          {key: 'eventEnd', label: 'Последний день события', type: 'date-ru', help: 'Только если событие идёт несколько дней.'},
          {key: 'p', label: 'Коротко (1–2 предложения)', type: 'textarea', rows: 3},
          {key: 'body', label: 'Полный текст', type: 'paragraphs', rows: 10, help: 'Абзацы разделяйте пустой строкой.'},
          {key: 'img', label: 'Фото', type: 'upload', kind: 'image', help: 'JPG, PNG или WEBP до 10 МБ. Без узнаваемых лиц.'},
          {key: 'imgAlt', label: 'Что на фото (для незрячих)', type: 'text', showIf: r => r.img},
          {key: 'noFaces', label: 'На фото нет узнаваемых лиц, или они размыты', type: 'checkbox', showIf: r => r.img, requiredIf: r => r.img},
          {key: 'source', label: 'Источник', type: 'text', help: 'Например: ПКСО АА Приморья.'},
          {key: 'gallery', label: 'Ещё фото', type: 'photos', help: 'Показываются в новости под текстом. Без узнаваемых лиц.'},
          {key: 'audio', label: 'Аудиозаписи', type: 'audiolist', help: 'Например, записи семинара по частям. MP3 или ссылка https://…'},
          {key: 'file', label: 'Файл к новости', type: 'upload', kind: 'doc', help: 'PDF или Word до 30 МБ — например, информационный листок.'},
          {key: 'fileCover', label: 'Обложка файла', type: 'upload', kind: 'image', help: 'Картинка первой страницы — для краткой сводки. Можно не загружать.'},
          {key: 'fileTitle', label: 'Надпись на кнопке файла', type: 'text', help: 'Если написать «Краткая сводка (PDF)» — в новости появится большая синяя карточка сводки с обложкой (между текстом и аудио). Пусто — обычная кнопка «Скачать PDF».'},
          {key: 'link', label: 'Кнопка-ссылка', type: 'url', help: 'Необязательно. Адрес https://… — например, ссылка для сбора взносов или регистрации. Откроется в новой вкладке.'},
          {key: 'linkTitle', label: 'Надпись на кнопке-ссылке', type: 'text', showIf: r => r.link, help: 'Например: «Внести взнос». Пусто — «Открыть ссылку».'},
          {key: 'u', label: 'Ссылка на подробности', type: 'url', help: 'Необязательно. По умолчанию ведёт к новости на главной.'}
        ]
      },
      {
        id: 'groups', group: 'Расписание', title: 'Группы и собрания', file: 'schedule', path: 'groups',
        hint: 'В карточке группы — город, дни, время, адрес и формат собраний. Группу, которая временно не собирается, лучше скрыть, а не удалять.',
        filter: {label: 'Город', options: all => [['', 'Все города'], ...all.cities.map(c => [c.name, c.name + ' (' + all.groups.filter(g => g.city === c.name).length + ')'])], match: (r, v) => !v || r.city === v},
        itemTitle: r => r.name || 'Без названия',
        itemMeta: (r, all) => { const ms = (all.meetings || []).filter(m => m.group === r.id).sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)); const ad = [...new Set(ms.map(m => m.address).filter(Boolean))].map(id => addrName(all, id)); return r.city + ' · ' + (ms.length ? ms.map(m => DSHORT[m.day] + ' ' + m.time + (m.format === 'online' ? ' онлайн' : m.format === 'hybrid' ? ' +онлайн' : '')).join(', ') : 'нет собраний') + (ad.length ? ' · ' + ad.join('; ') : '') + (r.allOpen ? ' · все открытые' : ''); },
        newItem: (all, filterValue) => ({id: '', name: '', city: filterValue || (all.cities[0] || {}).name || '', page: '', map: '', phone: '', channel: '', about: [], photos: [], allOpen: false, tags: [], onlineNote: '', hidden: false}),
        related: {
          key: '_meetings',
          load: (rec, all) => (all.meetings || []).filter(m => m.group === rec.id).sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)).map(m => ({...m})),
          apply: (next, rec, oldId, rows) => {
            next.addresses = next.addresses || [];
            const out = rows.map(m => {
              const x = {...m}; delete x._newAddress; delete x._newEntrance;
              if (x.address === '__new') {
                const text = (m._newAddress || '').trim();
                const same = next.addresses.find(a => a.address.trim().toLowerCase() === text.toLowerCase());
                if (same) x.address = same.id;
                else { const id = 'a-' + hex(3); next.addresses.push({id, address: text, entrance: (m._newEntrance || '').trim()}); x.address = id; m.address = id; m._newAddress = ''; }
              }
              if (x.format === 'in') { x.link = ''; x.platform = ''; }
              x.group = rec.id; return x;
            });
            next.meetings = next.meetings.filter(m => m.group !== oldId && m.group !== rec.id).concat(out);
          },
          check: rows => { for (const m of rows) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time || '')) return 'Время собрания — в формате ЧЧ:ММ.'; if (m.format !== 'online' && !m.address) return 'У очного собрания нужен адрес (или выберите формат «Онлайн»).'; if (m.address === '__new' && !(m._newAddress || '').trim()) return 'Впишите новый адрес.'; if (m.format !== 'in' && !m.link) return 'У онлайн-собрания нужна ссылка для подключения.'; } return ''; }
        },
        idFrom: 'name',
        onDelete: (r, all) => { const n = all.meetings.filter(m => m.group === r.id).length; return {confirm: n ? `Удалить группу «${r.name}» и её собрания (${n})? Лучше скрыть группу — тогда её можно вернуть.` : `Удалить группу «${r.name}»?`, apply: () => { all.meetings = all.meetings.filter(m => m.group !== r.id); }}; },
        fields: [
          {key: 'name', label: 'Название группы', type: 'text', required: true},
          {key: 'city', label: 'Город', type: 'select', required: true, options: all => all.cities.map(c => [c.name, c.name]), help: 'Нового города нет в списке? Добавьте его в разделе «Города».'},
          {key: '_meetings', label: 'Собрания', type: 'meetings', help: 'Время — по Владивостоку. Собрание длится час. Каждое собрание недели — отдельной строкой.'},
          {key: 'allOpen', label: 'Все собрания открытые', type: 'checkbox', help: 'Если не отмечено, собрания считаются закрытыми (кроме тех, где в примечании сказано иначе).'},
          {key: 'tags', label: 'Метки', type: 'tags', help: 'Через запятую. Например: женская.'},
          {key: 'onlineNote', label: 'Пометка для онлайн-собраний', type: 'text', help: 'Например: временно только онлайн.'},
          {key: 'phoneConsent', label: 'Телефон контактного лица — по согласию', type: 'select', options: consentOptions, help: 'Выберите подписанное согласие: номер и имя возьмутся из него и пропадут с сайта сами, если согласие отзовут или истечёт срок. Новое согласие — в разделе «Согласия».'},
          {key: 'phone', label: 'Телефон группы (служебный)', type: 'text', showIf: r => !r.phoneConsent, help: 'Только номер группы или комитета, не личный. Личный номер — через согласие выше. Несколько — через запятую.'},
          {key: 'phoneOrg', label: 'Это служебный номер, не личный (согласие не нужно)', type: 'checkbox', showIf: r => !r.phoneConsent && r.phone},
          {key: 'channel', label: 'Канал или чат группы', type: 'url', help: 'Telegram, MAX или другой — ссылка https://…'},
          {key: 'about', label: 'О группе и как найти', type: 'paragraphs', rows: 4, help: 'Только то, чего нет в адресе и расписании. Абзацы — через пустую строку.'},
          {key: 'photos', label: 'Фото входа и помещения', type: 'photos', help: 'Первое фото — главное. Без узнаваемых лиц.'},
          {key: 'map', label: 'Ссылка на карту (2ГИС, Яндекс)', type: 'url'},
          {key: 'id', label: 'Код (латиницей, для системы)', type: 'slug', readonlyAfterCreate: true},
          {key: 'hidden', label: 'Скрыть с сайта (группа временно не собирается)', type: 'checkbox'}
        ]
      },
      {
        id: 'meetings', group: 'Расписание', title: 'Все собрания списком', file: 'schedule', path: 'meetings',
        hint: 'Время — по Владивостоку. Собрание длится час.',
        filter: {label: 'Группа', options: all => [['', 'Все группы'], ...all.groups.map(g => [g.id, g.name + ' · ' + g.city])], match: (r, v) => !v || r.group === v},
        sort: (a, b, all) => groupName(all, a.group).localeCompare(groupName(all, b.group), 'ru') || a.day - b.day || a.time.localeCompare(b.time),
        itemTitle: (r, all) => groupName(all, r.group),
        itemMeta: (r, all) => DSHORT[r.day] + ' ' + r.time + ' · ' + (FORMAT.find(f => f[0] === r.format) || ['', 'Очно'])[1] + (r.address ? ' · ' + addrName(all, r.address) : ''),
        newItem: (all, filterValue) => ({group: filterValue || '', day: 1, time: '19:00', address: '', format: 'in', link: '', platform: '', note: ''}),
        fields: [
          {key: 'group', label: 'Группа', type: 'select', required: true, options: all => [['', '— выберите —'], ...all.groups.map(g => [g.id, g.name + ' · ' + g.city])]},
          {key: 'day', label: 'День недели', type: 'select', number: true, required: true, options: () => DAYS},
          {key: 'time', label: 'Начало (по Владивостоку)', type: 'time', required: true},
          {key: 'format', label: 'Формат', type: 'select', options: () => FORMAT},
          {key: 'address', label: 'Адрес', type: 'select', options: all => [['', '— без адреса (только онлайн) —'], ...all.addresses.map(a => [a.id, a.address])], help: 'Нового адреса нет в списке? Добавьте его в разделе «Адреса».'},
          {key: 'link', label: 'Ссылка для подключения', type: 'url', showIf: r => r.format !== 'in'},
          {key: 'platform', label: 'Платформа', type: 'text', showIf: r => r.format !== 'in', help: 'Zoom, MAX, Яндекс Телемост…'},
          {key: 'note', label: 'Примечание', type: 'text', help: 'Например: «Последняя суббота месяца — открытое». Слова «открытое/закрытое» сайт понимает сам.'}
        ]
      },
      {
        id: 'addresses', group: 'Расписание', title: 'Адреса', file: 'schedule', path: 'addresses',
        itemTitle: r => r.address || 'Без адреса',
        itemMeta: (r, all) => { const g = [...new Set(all.meetings.filter(m => m.address === r.id).map(m => groupName(all, m.group)))]; return g.length ? 'Группы: ' + g.join(', ') : 'Не используется'; },
        newItem: () => ({id: 'a-' + hex(3), address: '', entrance: ''}),
        onDelete: (r, all) => { const n = all.meetings.filter(m => m.address === r.id).length; return n ? {block: `Этот адрес указан в собраниях (${n}). Сначала поменяйте адрес у этих собраний.`} : {confirm: `Удалить адрес «${r.address}»?`}; },
        fields: [
          {key: 'address', label: 'Адрес', type: 'text', required: true, help: 'Улица, дом, помещение. Например: ул. Ленина, 22, Дом культуры, 1 этаж.'},
          {key: 'entrance', label: 'Как найти вход', type: 'text'},
          {key: 'map', label: 'Ссылка на карту (2ГИС, Яндекс)', type: 'url', help: 'Точка именно этого входа. Если пусто — маршрут берётся из ссылки группы (когда у группы один адрес) или из поиска адреса в 2ГИС.'}
        ]
      },
      {
        id: 'cities', group: 'Расписание', title: 'Города', file: 'schedule', path: 'cities',
        hint: 'Чтобы изменить группы, время и адреса города — нажмите «Группы».',
        itemTitle: r => r.name, itemMeta: (r, all) => { const g = all.groups.filter(x => x.city === r.name); return g.length ? 'Групп: ' + g.length + ' — ' + g.map(x => x.name).join(', ') : 'Групп нет'; },
        rowLink: r => ['Группы', '#groups/' + encodeURIComponent(r.name)],
        newItem: () => ({name: '', in: ''}),
        onDelete: (r, all) => { const n = all.groups.filter(g => g.city === r.name).length; return n ? {block: `В городе есть группы (${n}). Сначала перенесите или удалите их.`} : {confirm: `Удалить город «${r.name}»?`}; },
        fields: [
          {key: 'name', label: 'Город', type: 'text', required: true},
          {key: 'in', label: 'Как писать после «в»', type: 'text', help: 'Например: «Находке», «Большом Камне». Для заголовков «Ближайшие собрания в …» и «Анонимные Алкоголики в …». У каждого города с группами есть своя страница: aa25.ru/<название латиницей>/ (Находка — aa25.ru/nakhodka/). Картинка для страницы нового города — assets/images/cities/<адрес>.jpg, без неё показывается картинка Владивостока.'}
        ]
      },
      {
        id: 'online', group: 'Расписание', title: 'Онлайн-группы', file: 'online', path: null,
        hint: 'Онлайн-группы без своего адреса. Онлайн-собрания очных групп (например, «Пристань 611») добавляются в разделе «Собрания».',
        itemTitle: r => r.name, itemMeta: r => (r.platform || '') + (r.tz === 'MSK' ? ' · время по Москве' : ' · время по Владивостоку'),
        newItem: () => ({id: '', name: '', platform: 'Zoom', link: '', access: '', tz: 'MSK', everyHours: 0, times: [{time: '19:00', days: [1, 2, 3, 4, 5, 6, 7]}], big: '', when: '', inSchedule: true, hidden: false}),
        idFrom: 'name',
        fields: [
          {key: 'name', label: 'Название', type: 'text', required: true},
          {key: 'platform', label: 'Платформа', type: 'text', help: 'Zoom, MAX, Яндекс Телемост…'},
          {key: 'link', label: 'Ссылка для подключения', type: 'url', required: true},
          {key: 'access', label: 'Данные для входа', type: 'text', help: 'Например: ID 4513655750, код 283176.'},
          {key: 'tz', label: 'Время указано по', type: 'select', options: () => [['MSK', 'Москве'], ['VL', 'Владивостоку']]},
          {key: 'times', label: 'Время собраний', type: 'times', help: 'Сайт сам пересчитает московское время на владивостокское.'},
          {key: 'everyHours', label: 'Собрания каждые N часов (0 — нет)', type: 'number', min: 0, max: 24},
          {key: 'big', label: 'Крупная строка на карточке', type: 'text', help: 'Необязательно. Время в фигурных скобках пересчитается: «{07:00} и {13:00}».'},
          {key: 'when', label: 'Строка «Когда»', type: 'text', help: 'Необязательно. Например: «каждый день; во вторник и четверг первое собрание в {06:30}».'},
          {key: 'inSchedule', label: 'Показывать в расписании собраний', type: 'checkbox'},
          {key: 'id', label: 'Код (латиницей)', type: 'slug', readonlyAfterCreate: true},
          {key: 'hidden', label: 'Скрыть с сайта', type: 'checkbox'}
        ]
      },
      {
        id: 'speakers', group: 'Сайт', title: 'Спикерские', file: 'speakers', path: null, addTop: true,
        hint: 'Имя — только с первой буквой фамилии: «Ирина Л.». Раздел и записи закрыты паролем, его проверяет сервер (меняется в «Настройках»).',
        filter: {label: 'Год', options: all => [['', 'Все годы'], ...[...new Set(all.map(r => r.year).filter(Boolean))].sort().reverse().map(y => [y, y])], match: (r, v) => !v || r.year === v},
        itemTitle: r => r.name, itemMeta: r => (r.date ? r.date.split('-').reverse().join('.') : 'без даты') + ' · ' + (r.fellowship || 'АА'),
        newItem: () => ({id: 'speaker-' + hex(6), name: '', description: '', date: '', year: '', fellowship: 'АА', src: '', hidden: false}),
        warn: r => (r.name && !/^[А-ЯЁA-Z][а-яёa-z-]+( [А-ЯЁA-Z]\.)?$/.test(r.name.trim())) ? 'Проверьте имя: принято «Имя Ф.» — без полной фамилии.' : '',
        fields: [
          {key: 'name', label: 'Имя', type: 'text', required: true, help: 'Например: Ирина Л.'},
          {key: 'description', label: 'Подпись', type: 'textarea', rows: 3, required: true, help: 'Например: Ирина Л., 21 год трезвости, на группе «Вторяк», Владивосток 19/11/2026'},
          {key: 'date', label: 'Дата выступления', type: 'date'},
          {key: 'fellowship', label: 'Содружество', type: 'select', options: () => [['АА', 'АА'], ['Ал-Анон', 'Ал-Анон']]},
          {key: 'src', label: 'Аудиозапись', type: 'upload', kind: 'speaker', required: true, allowUrl: true, help: 'Загрузите mp3: файл попадёт в закрытую папку и будет доступен только после ввода пароля. Ссылка https://… на чужой сайт паролем не закрывается.'},
          {key: 'hidden', label: 'Скрыть с сайта', type: 'checkbox'}
        ]
      },
      {
        id: 'contacts-alanon', group: 'Близким (Ал-Анон)', title: 'Группы Ал-Анон', file: 'contacts', path: 'alanon',
        itemTitle: r => r.city + ' · ' + r.name, itemMeta: r => r.address + ' · ' + r.when,
        newItem: () => ({city: '', name: '«»', address: '', entry: '', when: '', hidden: false}),
        fields: [
          {key: 'city', label: 'Город', type: 'text', required: true, help: 'Например: Владивосток'},
          {key: 'name', label: 'Название группы', type: 'text', required: true, help: 'В кавычках: «Двенадцать»'},
          {key: 'address', label: 'Адрес', type: 'text', required: true, help: 'Улица и дом: ул. Гоголя, 35. По нему строится маршрут.'},
          {key: 'entry', label: 'Как пройти', type: 'text', help: 'Кабинет, подъезд, этаж, вход со двора'},
          {key: 'when', label: 'Дни и время', type: 'text', required: true, help: 'Например: вторник и четверг в 18:30'},
          {key: 'hidden', label: 'Скрыть с сайта', type: 'checkbox'}
        ]
      },
      ...[['phones', 'Телефоны', 'Номер', 'tel', 'Контакты'], ['emails', 'Почта', 'Адрес почты', 'mail', 'Контакты'], ['alanonPhones', 'Телефоны Ал-Анон', 'Номер', 'tel', 'Близким (Ал-Анон)']].map(([path, title, valueLabel, kind, group]) => ({
        id: 'contacts-' + path, group, title, file: 'contacts', path,
        itemTitle: r => r.label, itemMeta: r => (r.consent ? consentLabel(r.consent) : r.value + (kind === 'tel' && !r.org ? ' · ⚠ нет согласия и не отмечен как служебный' : '')) + (r.note ? ' · ' + r.note : ''),
        newItem: () => ({label: '', value: '', href: '', note: '', hidden: false}),
        fields: [
          {key: 'label', label: kind === 'tel' ? 'Город или подпись' : 'Подпись', type: 'text', required: true},
          ...(kind === 'tel' ? [{key: 'consent', label: 'Номер контактного лица — по согласию', type: 'select', options: consentOptions, help: 'Выберите подписанное согласие: номер и имя возьмутся из него и пропадут с сайта сами при отзыве или по сроку. Тогда номер ниже не нужен.'}] : []),
          {key: 'value', label: valueLabel, type: 'text', required: kind !== 'tel', requiredIf: r => kind === 'tel' && !r.consent, showIf: r => kind !== 'tel' || !r.consent, help: kind === 'tel' ? 'Только служебный номер (группы, комитета). Как показывать: +7 924 128-30-49. Ссылка для звонка сделается сама.' : ''},
          {key: 'href', label: 'Ссылка (необязательно)', type: 'text', showIf: r => kind !== 'tel' || !r.consent, help: kind === 'tel' ? 'Для WhatsApp: https://wa.me/79084467957' : ''},
          ...(kind === 'tel' ? [{key: 'org', label: 'Это служебный номер, не личный (согласие не нужно)', type: 'checkbox', showIf: r => !r.consent}] : []),
          {key: 'note', label: 'Пояснение', type: 'text'},
          {key: 'hidden', label: 'Скрыть с сайта', type: 'checkbox'}
        ]
      })),
      {
        id: 'contacts-links', group: 'Контакты', title: 'Полезные ссылки', file: 'contacts', path: 'links',
        itemTitle: r => r.title, itemMeta: r => r.url,
        newItem: () => ({url: 'https://', title: '', text: '', hidden: false}),
        fields: [
          {key: 'title', label: 'Название', type: 'text', required: true},
          {key: 'url', label: 'Адрес', type: 'url', required: true},
          {key: 'text', label: 'Описание', type: 'text'},
          {key: 'hidden', label: 'Скрыть с сайта', type: 'checkbox'}
        ]
      }
    ]
  };
  /* Согласия подгружает admin.js (window.AA_CONSENTS) */
  function consentOptions() {
    const list = (window.AA_CONSENTS || []).filter(c => c.kind === 'p1' && ['active', 'invited'].includes(c.state));
    return [['', '— нет (номер вписан вручную) —'], ...list.map(c => [c.id, (c.state === 'active' ? '' : '(ещё не подписано) ') + c.label + (c.public ? ' · ' + c.public : '')])];
  }
  function consentLabel(id) {
    const c = (window.AA_CONSENTS || []).find(x => x.id === id);
    if (!c) return 'по согласию ' + id;
    return c.public ? 'по согласию: ' + c.public : '⚠ согласие ' + ({invited: 'ещё не подписано', revoked: 'отозвано', expired: 'истекло', cancelled: 'отменено', lapsed: 'не подписано'}[c.state] || c.state) + ' — на сайте не показывается';
  }
  function groupName(all, id) { const g = (all.groups || []).find(x => x.id === id); return g ? g.name : '(нет группы)'; }
  function addrName(all, id) { const a = (all.addresses || []).find(x => x.id === id); return a ? a.address : '(нет адреса)'; }
})();
