# Univ-LA

Локальный AI-виджет для Adobe After Effects на macOS. Окно чата на Electron преобразует запрос в одну из поддерживаемых команд и показывает её перед выполнением. Связь с After Effects по Apple Events и ExtendScript.

## Запуск

Нужны macOS, Node.js 22+ и Adobe After Effects.

```sh
npm ci
npm start
```

Приложение открывается без API-ключа. Для запросов к модели выберите OpenAI или DeepSeek в настройках виджета и введите свой ключ. Локальные настройки, ключи, история и медиафайлы в репозиторий не входят.

Для проверки связи откройте новый пустой проект After Effects. При необходимости разрешите скриптам запись файлов в настройках Adobe и подтвердите запрос macOS на управление After Effects. Не начинайте проверку на рабочем проекте.

```sh
npm run check
npm test
```

Стек: Electron, Node.js, HTML/CSS/JavaScript и Adobe ExtendScript. Автотесты не заменяют проверку в установленном After Effects.
