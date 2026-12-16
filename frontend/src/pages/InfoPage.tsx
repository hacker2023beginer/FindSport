import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export type InfoTopic = 'about' | 'contacts' | 'help' | 'privacy' | 'terms' | 'rules';

interface SectionBlock {
  heading: string;
  body: string[];
}

const CONTENT: Record<InfoTopic, { ru: SectionBlock[]; en: SectionBlock[] }> = {
  about: {
    ru: [
      {
        heading: 'Назначение платформы',
        body: [
          'FindSport — единый веб-каталог спортивных мероприятий, клубов, секций и тренеров Республики Беларусь. Платформа объединяет организаторов спортивных событий и участников, позволяя находить актуальные старты, тренировки и турниры по областям, видам спорта, возрасту и стоимости.',
          'Все профили организаций, тренеров и карточки мероприятий проходят предварительную модерацию, что гарантирует достоверность расписания, контактов и условий участия.',
        ],
      },
      {
        heading: 'Ключевые возможности',
        body: [
          '• Полнотекстовый поиск и многопараметрическая фильтрация по 6 областям Беларуси и г. Минску, видам спорта, форматам и свободным местам.',
          '• Интерактивная карта OpenStreetMap с точными координатами спортивных площадок и кластеризацией.',
          '• Онлайн-подача заявок на участие, отслеживание статуса в личном кабинете и мгновенные уведомления в реальном времени.',
          '• Личный кабинет поставщика для управления профилями, мероприятиями, медиаматериалами и заявками участников.',
        ],
      },
    ],
    en: [
      {
        heading: 'Platform Mission',
        body: [
          'FindSport is a unified discovery and registration platform for sports events, clubs, schools, and coaches across the Republic of Belarus. Participants can find verified competitions, trainings, and tournaments filtered by region, sport, age group, and price.',
          'Every organization profile, coach card, and event listing goes through editorial moderation to keep schedules, contacts, and participation terms accurate.',
        ],
      },
      {
        heading: 'Core Capabilities',
        body: [
          '• Full-text search and multi-facet filtering across all 6 Belarus regions and Minsk, sports, event formats, and available seats.',
          '• Interactive OpenStreetMap view with venue coordinates and automatic marker clustering.',
          '• Online registration requests with seat tracking and real-time in-app and email notifications.',
          '• Dedicated provider portal for managing profiles, events, media files, and participant applications.',
        ],
      },
    ],
  },
  contacts: {
    ru: [
      {
        heading: 'Служба поддержки и модерации',
        body: [
          'По вопросам регистрации организаций, прохождения модерации, технической поддержки и обработки обращений субъектов персональных данных обращайтесь по электронной почте support@findsport.by.',
          'Режим обработки обращений: понедельник – пятница, 09:00 – 18:00 по минскому времени (UTC+3).',
          'Юрисдикция: Республика Беларусь, г. Минск.',
        ],
      },
    ],
    en: [
      {
        heading: 'Support & Moderation Desk',
        body: [
          'For organization onboarding, moderation inquiries, technical support, and personal data requests, please contact us at support@findsport.by.',
          'Support hours: Monday – Friday, 09:00 – 18:00 Minsk time (UTC+3).',
          'Jurisdiction: Republic of Belarus, Minsk.',
        ],
      },
    ],
  },
  help: {
    ru: [
      {
        heading: 'Как подать заявку на мероприятие?',
        body: [
          'Найдите подходящее мероприятие в каталоге или на карте, откройте его карточку, выберите тариф участия и заполните контактные данные. После отправки заявка появится в разделе «Личный кабинет → Мои заявки». Организатор подтвердит или отклонит её с уведомлением по e-mail и в интерфейсе.',
        ],
      },
      {
        heading: 'Как опубликовать мероприятия от имени клуба или тренера?',
        body: [
          'Зарегистрируйте учетную запись с типом «Организация или тренер», создайте профиль в «Кабинете поставщика» и отправьте его на подтверждение модератору. После одобрения профиля вы сможете создавать и отправлять на публикацию неограниченное количество мероприятий.',
        ],
      },
      {
        heading: 'Какие форматы файлов поддерживаются?',
        body: [
          'Фотографии: JPG, PNG и WebP размером до 5 МБ (EXIF-метаданные автоматически удаляются при загрузке). Документы и положения: PDF и DOCX размером до 20 МБ без макросов. Видеоматериалы: публичные ссылки на YouTube, Vimeo и Google Drive.',
        ],
      },
    ],
    en: [
      {
        heading: 'How do I register for an event?',
        body: [
          'Find an event in the catalog or on the map, open its details page, pick a participation tier, and submit your contact details. You can track the confirmation status under Account → My bookings.',
        ],
      },
      {
        heading: 'How do organizations and coaches publish events?',
        body: [
          'Create an account with the "Organization or coach" role, fill in your provider profile in the Provider Portal, and submit it for verification. Once approved by a moderator, you can create and publish events.',
        ],
      },
      {
        heading: 'Which media formats are supported?',
        body: [
          'Images: JPG, PNG, and WebP up to 5 MB (EXIF metadata is stripped automatically). Documents: PDF and DOCX up to 20 MB without VBA macros. Videos: public links to YouTube, Vimeo, or Google Drive.',
        ],
      },
    ],
  },
  privacy: {
    ru: [
      {
        heading: '1. Общие положения',
        body: [
          'Настоящая Политика разработана в соответствии с Законом Республики Беларусь от 07.05.2021 № 99-З «О защите персональных данных» и определяет порядок обработки и меры защиты персональных данных пользователей платформы FindSport.',
        ],
      },
      {
        heading: '2. Состав и цели обработки данных',
        body: [
          'Обрабатываются только данные, предоставленные пользователем: адрес электронной почты, отображаемое имя, номер телефона, регион проживания, выбранные виды спорта, контактные данные в заявках и опубликованные отзывы.',
          'Данные используются исключительно для функционирования личного кабинета, передачи заявок организаторам выбранных мероприятий, направления сервисных уведомлений и (при отдельном согласии) персонализации рекомендаций.',
        ],
      },
      {
        heading: '3. Права субъекта персональных данных',
        body: [
          'Вы вправе в любой момент изменить свои данные, отозвать согласие на персонализацию и e-mail-рассылки, выгрузить копию всех своих данных в формате JSON или удалить учетную запись с анонимизацией персональных данных в разделе «Личный кабинет → Безопасность».',
        ],
      },
    ],
    en: [
      {
        heading: '1. General Provisions',
        body: [
          'This Privacy Policy complies with Law of the Republic of Belarus No. 99-Z dated May 7, 2021 "On Personal Data Protection" and describes how FindSport collects, processes, and safeguards personal data.',
        ],
      },
      {
        heading: '2. Data Collected and Purpose',
        body: [
          'We process only the information you provide: email address, display name, phone number, region, sport interests, booking contact details, and submitted reviews.',
          'Data is used solely to operate your account, deliver event registration requests to organizers, send service notifications, and — only with explicit opt-in consent — personalize event recommendations.',
        ],
      },
      {
        heading: '3. Your Rights',
        body: [
          'At any time under Account → Security you can update your profile, withdraw personalization or email consents, export all your personal data in JSON format, or permanently delete and anonymize your account.',
        ],
      },
    ],
  },
  terms: {
    ru: [
      {
        heading: '1. Предмет соглашения',
        body: [
          'Платформа FindSport предоставляет информационно-поисковый сервис и инструмент подачи заявок на спортивные мероприятия в Республике Беларусь. Платформа не осуществляет прием денежных средств — условия и порядок оплаты определяются непосредственно организатором.',
        ],
      },
      {
        heading: '2. Обязанности пользователей и поставщиков',
        body: [
          'Участники обязуются указывать достоверные контактные данные в заявках и соблюдать корректный тон в отзывах. Поставщики несут ответственность за актуальность расписания, стоимости, наличия мест и достоверность публикуемых материалов.',
        ],
      },
      {
        heading: '3. Безопасность учетной записи',
        body: [
          'Пользователь обязан сохранять конфиденциальность пароля и средств двухфакторной аутентификации. При нарушении правил платформы администрация вправе ограничить доступ к учетной записи с немедленным прекращением активных сессий.',
        ],
      },
    ],
    en: [
      {
        heading: '1. Scope of Service',
        body: [
          'FindSport provides a sports discovery catalog and registration request workflow for events in the Republic of Belarus. FindSport does not process online payments; payment terms are arranged directly with the organizer.',
        ],
      },
      {
        heading: '2. User & Provider Responsibilities',
        body: [
          'Participants agree to provide accurate contact information and respectful reviews. Providers are responsible for keeping schedules, fees, seat limits, and event details accurate and up to date.',
        ],
      },
      {
        heading: '3. Account Security',
        body: [
          'Users must protect their passwords and 2FA credentials. Accounts violating platform rules may be suspended with immediate revocation of active sessions.',
        ],
      },
    ],
  },
  rules: {
    ru: [
      {
        heading: '1. Требования к карточкам мероприятий',
        body: [
          'Карточка должна содержать понятное название, описание, условия участия, точные дату и время проведения (по минскому времени UTC+3), населенный пункт в Республике Беларусь, минимум один вид спорта и хотя бы один тариф участия (включая 0 BYN для бесплатных событий).',
        ],
      },
      {
        heading: '2. Модерация и обновление опубликованных карточек',
        body: [
          'Новые карточки и существенные правки (название, дата, место, описание, медиафайлы) проверяются модератором. На время проверки обновлений посетители продолжают видеть ранее одобренную версию карточки.',
        ],
      },
      {
        heading: '3. Медиафайлы и отзывы',
        body: [
          'Запрещается размещать материалы, нарушающие законодательство РБ, авторские права или содержащие ненормативную лексику. В случае отклонения модератор указывает конкретную причину доработки.',
        ],
      },
    ],
    en: [
      {
        heading: '1. Event Listing Standards',
        body: [
          'Each listing must provide a clear title, description, participation conditions, exact start time (Minsk time, UTC+3), locality in Belarus, at least one sport, and at least one pricing tier (0 BYN for free events).',
        ],
      },
      {
        heading: '2. Moderation & Revisions',
        body: [
          'New listings and material edits (title, schedule, venue, description, media) are reviewed by moderators. While an edit is under review, visitors continue seeing the last approved version.',
        ],
      },
      {
        heading: '3. Media & Reviews Policy',
        body: [
          'Content violating Belarusian law, copyrights, or containing offensive language is prohibited. Every rejection includes an explicit reason from the moderator.',
        ],
      },
    ],
  },
};

export function InfoPage({ topic }: { topic: InfoTopic }) {
  const { t } = useTranslation();
  const { lang } = useAuth();
  const blocks = lang === 'EN' ? CONTENT[topic].en : CONTENT[topic].ru;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{t(`info.${topic}Title`)}</h1>
        <p className="text-base text-slate-600 leading-relaxed">{t(`info.${topic}Lead`)}</p>
      </div>

      {topic === 'contacts' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-5 flex items-start gap-3">
              <Mail className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">E-mail</p>
                <a href="mailto:support@findsport.by" className="text-sm font-semibold text-slate-900 hover:text-emerald-700">
                  support@findsport.by
                </a>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 flex items-start gap-3">
              <Clock className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">{t('providerCard.workingHours')}</p>
                <p className="text-sm font-semibold text-slate-900">09:00–18:00 (UTC+3)</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 flex items-start gap-3">
              <MapPin className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">{t('providerCard.address')}</p>
                <p className="text-sm font-semibold text-slate-900">
                  {lang === 'EN' ? 'Minsk, Republic of Belarus' : 'г. Минск, Республика Беларусь'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="space-y-4">
        {blocks.map((block) => (
          <Card key={block.heading}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                {block.heading}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700 leading-relaxed">
              {block.body.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="pt-2">
        <Link to="/catalog">
          <Button variant="outline">{t('nav.catalog')}</Button>
        </Link>
      </div>
    </div>
  );
}
