/**
 * Setup dos testes unitários: mesmo idioma de mensagens do zod que a API usa em produção.
 *
 * @module setup-zod
 * @author presencia.com.br
 */
import { configureZodLocale } from '@/config/zod-locale.js';

configureZodLocale();
