import type * as React from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/page.tsx';
import { Card, CardContent } from '../components/ui/card.tsx';
import { LEGAL, legalIsDraft } from '../lib/legal.ts';

/**
 * Termos de uso e Política de privacidade (LGPD, CDC, Marco Civil). Descrevem o
 * que o site faz HOJE; recursos futuros (contas, pagamentos, pixels) aparecem
 * como regras que só passam a valer quando forem ativados, com aviso prévio.
 */

function DraftBanner() {
  if (!legalIsDraft()) return null;
  return (
    <p
      role="note"
      className="rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-3 text-xs text-warning"
    >
      Rascunho: faltam os dados do responsável pelo site (nome ou razão social, CPF ou CNPJ e e-mail
      de contato).
    </p>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function LegalShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <PageHeader title={title} description={description} />
      <DraftBanner />
      <Card>
        <CardContent className="flex flex-col gap-6 pt-6 text-sm leading-relaxed text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
          {children}
          <p className="border-t pt-4 text-xs">
            Versão de {LEGAL.updatedAt}. Responsável: {LEGAL.controller} ({LEGAL.document}).
            Contato: {LEGAL.email}.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Termos de uso"
      description="As regras para usar o CryptoRadar. Ao acessar o site ou a API, você concorda com elas."
    >
      <Section title="1. O que é o CryptoRadar">
        <p>
          O CryptoRadar é uma ferramenta de <strong>monitoramento de dados de mercado</strong>. Ele
          coleta dados públicos da Binance (preços, volumes e, quando há, dados de derivativos) e
          calcula métricas técnicas com regras fixas e públicas, descritas na página{' '}
          <Link to="/metodologia" className="underline underline-offset-2">
            Metodologia
          </Link>
          . O resultado é mostrado como números, gráficos e leituras descritivas (positiva, negativa
          ou neutra) do que os indicadores registraram.
        </p>
      </Section>

      <Section title="2. Conteúdo informativo, não recomendação">
        <ul>
          <li>
            Todo o conteúdo é <strong>exclusivamente informativo e educacional</strong>. Não é
            recomendação, consultoria, análise de valores mobiliários nem oferta de compra ou venda
            de qualquer ativo.
          </li>
          <li>
            O CryptoRadar não conhece a sua situação financeira, seus objetivos nem o seu perfil de
            risco, e não avalia se um ativo é adequado para você.
          </li>
          <li>
            As métricas descrevem dados passados e <strong>não preveem preços</strong>. O score de
            alinhamento não é probabilidade de alta, de queda ou de lucro.
          </li>
          <li>
            O CryptoRadar não é corretora nem exchange: não guarda recursos, não executa ordens e
            nunca pede chaves de API, senhas de corretora ou carteiras.
          </li>
          <li>
            As decisões de investimento são <strong>só suas</strong>. Se precisar de orientação
            personalizada, procure um profissional autorizado pela CVM.
          </li>
        </ul>
      </Section>

      <Section title="3. Riscos">
        <p>
          Criptoativos são muito voláteis, podem perder todo o valor e, em geral, não têm a proteção
          do Fundo Garantidor de Créditos. Resultados passados não garantem resultados futuros.
          Ações tokenizadas não dão posse direta da ação e sua disponibilidade depende do país; por
          isso o site mostra só os dados brutos delas.
        </p>
      </Section>

      <Section title="4. Dados de terceiros e disponibilidade">
        <ul>
          <li>
            Os dados vêm de fontes externas e podem ter atrasos, lacunas ou erros. O site avisa
            quando a coleta está parada ou a cobertura é baixa, mas não garante que os dados estejam
            completos ou corretos.
          </li>
          <li>
            A versão de demonstração mostra uma foto dos dados em uma data fixa e não se atualiza.
          </li>
          <li>
            O site e a API podem ficar fora do ar, mudar ou ser descontinuados, inclusive para
            manutenção.
          </li>
        </ul>
      </Section>

      <Section title="5. Uso permitido">
        <p>
          Você pode consultar o site e usar a API pública para fins pessoais e de estudo. É
          proibido:
        </p>
        <ul>
          <li>sobrecarregar o serviço, burlar limites de uso ou tentar acessar áreas restritas;</li>
          <li>
            apresentar os dados do CryptoRadar como recomendação de investimento, sinal de operação
            ou promessa de retorno;
          </li>
          <li>usar o serviço para qualquer atividade ilegal.</li>
        </ul>
        <p>Podemos limitar ou bloquear acessos que descumpram estas regras.</p>
      </Section>

      <Section title="6. Planos pagos (quando existirem)">
        <p>Hoje o CryptoRadar é gratuito. Se forem criados planos pagos:</p>
        <ul>
          <li>
            o que se paga é o <strong>acesso a recursos</strong> (por exemplo: histórico ampliado,
            exportação, alertas configurados pelo próprio usuário, acesso à API), nunca indicações
            de compra ou venda;
          </li>
          <li>
            preço, periodicidade, renovação e forma de cancelamento serão informados com clareza
            antes da contratação;
          </li>
          <li>
            na contratação pela internet, você pode desistir em até 7 dias e receber o valor de
            volta (art. 49 do Código de Defesa do Consumidor);
          </li>
          <li>o cancelamento poderá ser feito a qualquer momento, pelo próprio site.</li>
        </ul>
      </Section>

      <Section title="7. Propriedade intelectual">
        <p>
          A marca, o código e os textos do CryptoRadar pertencem ao responsável pelo site, salvo
          indicação em contrário. Os dados de mercado pertencem às suas fontes. Os gráficos usam a
          biblioteca TradingView Lightweight Charts™, com a atribuição exigida pela licença.
        </p>
      </Section>

      <Section title="8. Responsabilidade">
        <p>
          Como o conteúdo é informativo e as decisões são suas, o CryptoRadar não responde por
          perdas, ganhos não obtidos ou decisões tomadas com base nos dados exibidos, nos limites
          permitidos pela lei. Nada nestes termos afasta direitos garantidos pelo Código de Defesa
          do Consumidor.
        </p>
      </Section>

      <Section title="9. Privacidade">
        <p>
          O tratamento de dados pessoais está descrito na{' '}
          <Link to="/privacidade" className="underline underline-offset-2">
            Política de privacidade
          </Link>
          .
        </p>
      </Section>

      <Section title="10. Mudanças nestes termos">
        <p>
          Podemos atualizar estes termos. A data da versão fica no fim da página. Mudanças
          relevantes serão avisadas no site antes de valer.
        </p>
      </Section>

      <Section title="11. Lei aplicável e foro">
        <p>
          Estes termos seguem as leis do Brasil. Se você for consumidor, pode propor ação no foro do
          seu domicílio.
        </p>
      </Section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      title="Política de privacidade"
      description="Quais dados pessoais o CryptoRadar trata, por quê e como você controla isso (Lei 13.709/2018, LGPD)."
    >
      <Section title="Resumo">
        <ul>
          <li>Hoje o site funciona sem cadastro e sem login para visitantes.</li>
          <li>
            Não usamos cookies de rastreamento, pixels de anúncios nem ferramentas de análise de
            tráfego.
          </li>
          <li>Suas preferências e favoritos ficam só no seu navegador.</li>
          <li>Não vendemos dados pessoais.</li>
        </ul>
      </Section>

      <Section title="1. Quem é o responsável">
        <p>
          O controlador dos dados é {LEGAL.controller} ({LEGAL.document}). Para dúvidas ou pedidos
          sobre seus dados, escreva para {LEGAL.email}.
        </p>
      </Section>

      <Section title="2. Dados que tratamos hoje">
        <ul>
          <li>
            <strong>Preferências no seu navegador.</strong> Horizonte e seção com que o radar abre e
            sua lista de favoritos ficam gravados no armazenamento local do seu navegador. Não são
            enviados para nós. Você pode apagá-los em{' '}
            <Link to="/preferencias" className="underline underline-offset-2">
              Preferências
            </Link>{' '}
            ou limpando os dados do navegador.
          </li>
          <li>
            <strong>Registros técnicos de acesso.</strong> Os serviços que hospedam o site e a API
            podem registrar endereço IP, data e hora, página acessada e tipo de navegador, para
            segurança e funcionamento. Base legal: legítimo interesse (art. 7º, IX, da LGPD) e,
            quando aplicável, a guarda de registros de acesso exigida pelo Marco Civil da Internet
            (Lei 12.965/2014, art. 15).
          </li>
          <li>
            <strong>Área administrativa.</strong> Só para administradores do site: um cookie de
            sessão estritamente necessário para manter o login. Visitantes não recebem esse cookie.
          </li>
          <li>
            <strong>Contato.</strong> Se você nos escrever, usamos o seu e-mail e o que você enviar
            só para responder.
          </li>
        </ul>
      </Section>

      <Section title="3. Cookies, pixels e tecnologias parecidas">
        <p>
          Hoje usamos apenas o armazenamento local para preferências e, na área administrativa, um
          cookie de sessão. Os dois são necessários ao funcionamento e não rastreiam você.
        </p>
        <p>
          Se no futuro passarmos a usar ferramentas de medição de audiência ou pixels de anúncios
          (por exemplo, Google Analytics ou Meta Pixel), elas só serão carregadas{' '}
          <strong>depois do seu consentimento</strong>, dado em um aviso no site que permite aceitar
          ou recusar por categoria. Recusar não impede o uso do site, e você poderá mudar a escolha
          a qualquer momento. Esta política será atualizada antes, com a lista de ferramentas e
          empresas envolvidas.
        </p>
      </Section>

      <Section title="4. Contas e pagamentos (quando existirem)">
        <p>Se forem criadas contas de usuário ou planos pagos:</p>
        <ul>
          <li>
            trataremos nome, e-mail e senha (guardada de forma cifrada) para criar e manter a sua
            conta, com base na execução do contrato (art. 7º, V);
          </li>
          <li>
            os pagamentos serão processados por um intermediário de pagamento; não guardaremos o
            número do seu cartão;
          </li>
          <li>
            dados de cobrança e notas fiscais serão guardados pelo prazo exigido pela legislação
            fiscal (art. 7º, II).
          </li>
        </ul>
      </Section>

      <Section title="5. Com quem compartilhamos">
        <p>
          Só com prestadores de serviço necessários ao funcionamento, como hospedagem do site, da
          API e do banco de dados, que tratam os dados em nosso nome. Também podemos compartilhar
          dados quando a lei ou uma ordem judicial exigir.
        </p>
      </Section>

      <Section title="6. Transferência internacional">
        <p>
          Alguns desses prestadores mantêm servidores fora do Brasil (por exemplo, nos Estados
          Unidos e na Europa). Nesses casos, a transferência segue o art. 33 da LGPD, com
          prestadores que adotam garantias de proteção de dados.
        </p>
      </Section>

      <Section title="7. Por quanto tempo guardamos">
        <p>
          Registros técnicos de acesso, pelo tempo necessário à segurança e ao que a lei exigir (no
          Marco Civil, 6 meses, quando aplicável). Mensagens de contato, até o assunto ser
          resolvido. Dados de conta e pagamento, se existirem, enquanto a conta estiver ativa e,
          depois, pelo prazo legal.
        </p>
      </Section>

      <Section title="8. Seus direitos">
        <p>Pela LGPD (art. 18), você pode pedir a qualquer momento:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos;</li>
          <li>portabilidade;</li>
          <li>informação sobre com quem compartilhamos;</li>
          <li>revogação do consentimento, quando ele for a base do tratamento.</li>
        </ul>
        <p>
          Escreva para {LEGAL.email}. Responderemos em até 15 dias. Você também pode reclamar à
          Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </Section>

      <Section title="9. Segurança">
        <p>
          Usamos conexão cifrada (HTTPS), acesso restrito aos sistemas e o mínimo de dados possível.
          Nenhum sistema é totalmente imune a incidentes; se ocorrer um que possa causar risco
          relevante, avisaremos os afetados e a ANPD, como manda a lei.
        </p>
      </Section>

      <Section title="10. Menores de idade">
        <p>O CryptoRadar não é destinado a menores de 18 anos.</p>
      </Section>

      <Section title="11. Mudanças nesta política">
        <p>
          Podemos atualizar esta política. A data da versão fica no fim da página, e mudanças
          relevantes serão avisadas no site antes de valer.
        </p>
      </Section>
    </LegalShell>
  );
}
