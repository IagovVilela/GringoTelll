# Estratégia Piloto — Cidade e Verticais

## Decisão: Rio de Janeiro

### Por que Rio (e não SP ou Floripa)

| Critério | Rio | São Paulo | Florianópolis |
|----------|-----|-----------|---------------|
| Volume de expats/nômades | Alto | Muito alto | Médio |
| Dor de adaptação (idioma + saúde) | Muito alta | Alta | Média |
| Concorrência relocation B2B | Média | Alta | Baixa |
| Custo de aquisição supply | Médio | Alto | Baixo |
| Potencial turismo + residência | Excelente | Bom | Bom |
| Comunidade expat ativa | InterNations RJ, grupos WhatsApp | Maior, mais fragmentada | Crescendo |

**Rio vence** por combinar alto volume de estrangeiros, dor intensa de adaptação (especialmente saúde e burocracia pós-chegada) e comunidade expat ativa, com custo de supply menor que SP.

### Bairros foco inicial

- **Zona Sul:** Copacabana, Ipanema, Leblon — expats e turistas de longa estadia
- **Centro/Santa Teresa:** nômades digitais e artistas
- **Barra da Tijuca:** famílias expatriadas

## Verticais iniciais

### 1. Saúde (prioridade #1)

**Por quê:** Maior urgência. Estrangeiros não sabem SUS vs particular, convênio, como agendar, idioma no consultório.

**Serviços MVP:**
- Agendamento de consulta particular com clínica bilíngue
- Acompanhamento presencial ao hospital/clínica ("Go-with-me")
- Explicação de plano de saúde / convênio internacional
- Tradução de receitas e laudos

**Especialistas alvo:** Assistentes bilíngues (não médicos), enfermeiros, recepcionistas de clínicas internacionais.

### 2. Burocracia (prioridade #2)

**Por quê:** Bloqueador universal. Sem CPF não abre banco, não aluga, não contrata plano.

**Serviços MVP:**
- Obtenção de CPF (acompanhamento Correios/Receita)
- Abertura de conta bancária
- Registro Nacional Migratório (RNM) — orientação + acompanhamento
- Contrato de aluguel (tradução e explicação)

**Especialistas alvo:** Assistentes administrativos, despachantes documentalistas, corretores bilíngues.

## Metas do piloto (90 dias)

| Métrica | Meta |
|---------|------|
| Especialistas verificados no Rio | 20 (10 saúde + 10 burocracia) |
| Playbooks publicados | 6 (3 saúde + 3 burocracia) |
| Bookings completados | 50 |
| Ticket médio | R$ 150–350 |
| NPS | > 45 |

## Expansão planejada

1. **Mês 4–6:** São Paulo (saúde + burocracia)
2. **Mês 7–9:** Florianópolis (nômades digitais)
3. **Mês 10+:** Gastronomia e mobilidade como 3ª vertical

## Configuração no app

A cidade piloto está configurada em `src/lib/config.ts` como `Rio de Janeiro` com categorias `HEALTH` e `BUREAUCRACY` ativas no seed.
