import MockAdapter from 'axios-mock-adapter';

import { env } from '@/config/env';
import {
  api,
  clearAccessToken,
  hasAccessToken,
  setAccessToken,
  setRefreshHandler,
  setUnauthorizedHandler,
} from '@/services/http/api';

describe('api (axios instance)', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    clearAccessToken();
    setUnauthorizedHandler(undefined);
    setRefreshHandler(undefined);
  });

  afterEach(() => {
    mock.restore();
  });

  it('não envia header Authorization quando nenhum token foi definido', async () => {
    mock.onGet('/products').reply(200, []);

    const response = await api.get('/products');

    expect(response.config.headers.Authorization).toBeUndefined();
  });

  it('envia o token como Bearer no header Authorization após setAccessToken', async () => {
    setAccessToken('meu-token-123');
    mock.onGet('/products').reply(200, []);

    const response = await api.get('/products');

    expect(response.config.headers.Authorization).toBe('Bearer meu-token-123');
  });

  it('ignora token vazio/whitespace, tratando como ausência de token', async () => {
    setAccessToken('   ');
    mock.onGet('/products').reply(200, []);

    const response = await api.get('/products');

    expect(response.config.headers.Authorization).toBeUndefined();
  });

  it('para de enviar o token depois de clearAccessToken', async () => {
    setAccessToken('meu-token-123');
    clearAccessToken();
    mock.onGet('/products').reply(200, []);

    const response = await api.get('/products');

    expect(response.config.headers.Authorization).toBeUndefined();
  });

  it('chama o unauthorizedHandler e limpa o token em uma resposta 401', async () => {
    const handler = jest.fn();
    setAccessToken('token-expirado');
    setUnauthorizedHandler(handler);
    // Sessão encerrada de verdade: o refresh responde que não há mais sessão.
    setRefreshHandler(async () => null);
    mock.onGet('/profile').reply(401);

    await expect(api.get('/profile')).rejects.toBeTruthy();

    expect(handler).toHaveBeenCalledTimes(1);

    // Confirma que o token foi limpo: uma nova requisição não deve mais
    // enviar o header Authorization.
    mock.onGet('/products').reply(200, []);
    const response = await api.get('/products');
    expect(response.config.headers.Authorization).toBeUndefined();
  });

  it('sem refresh handler, um 401 apenas rejeita e mantém o token', async () => {
    const handler = jest.fn();
    setAccessToken('token-expirado');
    setUnauthorizedHandler(handler);
    mock.onGet('/profile').reply(401);

    await expect(api.get('/profile')).rejects.toBeTruthy();

    expect(handler).not.toHaveBeenCalled();
    expect(hasAccessToken()).toBe(true);
  });

  it('não chama o unauthorizedHandler para outros códigos de erro (ex.: 500)', async () => {
    const handler = jest.fn();
    setAccessToken('token-valido');
    setUnauthorizedHandler(handler);
    mock.onGet('/profile').reply(500);

    await expect(api.get('/profile')).rejects.toBeTruthy();

    expect(handler).not.toHaveBeenCalled();
  });

  it('usa a baseURL configurada em env.apiUrl', () => {
    expect(api.defaults.baseURL).toBe(env.apiUrl);
  });

  it('usa timeout de 15 segundos', () => {
    expect(api.defaults.timeout).toBe(15_000);
  });
});
