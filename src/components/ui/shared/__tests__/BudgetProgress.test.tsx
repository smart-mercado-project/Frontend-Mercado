import { render, screen } from '@testing-library/react-native';

import { BudgetProgress } from '@/components/ui/shared/BudgetProgress';

describe('BudgetProgress', () => {
  it('calcula e exibe a porcentagem usada corretamente', async () => {
    await render(<BudgetProgress spent={50} limit={200} />);

    expect(screen.getByText('25% used')).toBeTruthy();
  });

  it('exibe o valor restante formatado em BRL quando dentro do orçamento', async () => {
    await render(<BudgetProgress spent={150} limit={200} />);

    expect(screen.getByText(/remaining/)).toBeTruthy();
    expect(screen.getByText(/R\$\s?50,00/)).toBeTruthy();
  });

  it('expõe a porcentagem correta via accessibilityValue (progressbar)', async () => {
    await render(<BudgetProgress spent={80} limit={200} />);

    const progressbar = screen.getByLabelText('Budget used: 40%');

    expect(progressbar.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 40,
    });
  });

  it('sinaliza estouro de orçamento quando o gasto ultrapassa o limite', async () => {
    await render(<BudgetProgress spent={250} limit={200} />);

    expect(screen.getByText(/over budget/)).toBeTruthy();
    // 250/200 = 125%, mas a barra de preenchimento não deve passar de 100%
    const progressbar = screen.getByLabelText('Budget used: 125%');
    expect(progressbar.props.accessibilityValue.now).toBe(100);
  });

  it('calcula o valor excedente corretamente quando estoura o orçamento', async () => {
    await render(<BudgetProgress spent={250} limit={200} />);

    // Excedente esperado: R$ 50,00 (250 - 200)
    expect(screen.getByText(/R\$\s?50,00 over budget/)).toBeTruthy();
  });

  it('exibe "No budget limit set" quando o limite é zero', async () => {
    await render(<BudgetProgress spent={50} limit={0} />);

    expect(screen.getByText('No budget limit set')).toBeTruthy();
  });

  it('trata valores negativos de "spent" como zero (não permite gasto negativo)', async () => {
    await render(<BudgetProgress spent={-30} limit={100} />);

    expect(screen.getByText('0% used')).toBeTruthy();
  });

  it('trata valores não finitos (NaN/Infinity) como zero, sem quebrar o cálculo', async () => {
    await render(<BudgetProgress spent={NaN} limit={100} />);

    expect(screen.getByText('0% used')).toBeTruthy();
  });

  it('arredonda a porcentagem para o inteiro mais próximo', async () => {
    // 33.333...% deve arredondar para 33%
    await render(<BudgetProgress spent={100} limit={300} />);

    expect(screen.getByText('33% used')).toBeTruthy();
  });

  it('respeita a moeda customizada quando fornecida', async () => {
    await render(<BudgetProgress spent={10} limit={100} currency="USD" />);

    expect(screen.getByText(/US\$\s?10,00/)).toBeTruthy();
  });
});
