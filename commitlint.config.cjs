/**
 * Regras de mensagem de commit: Conventional Commits, só a linha de título, escopo em
 * kebab-case e sem travessões.
 *
 * @module commitlint.config
 * @author presencia.com.br
 */
module.exports = {
    extends: ['@commitlint/config-conventional'],
    plugins: [
        {
            rules: {
                'sem-travessao': ({ raw }) => [
                    !/[–—]/.test(raw ?? ''),
                    'não use travessões (— ou –) na mensagem de commit',
                ],
            },
        },
    ],
    rules: {
        'type-enum': [
            2,
            'always',
            ['feat', 'fix', 'refactor', 'perf', 'test', 'docs', 'style', 'build', 'ci', 'chore'],
        ],
        'scope-case': [2, 'always', 'kebab-case'],
        'subject-case': [0, 'never'],
        'body-empty': [2, 'always'],
        'footer-empty': [2, 'always'],
        'sem-travessao': [2, 'always'],
    },
};
