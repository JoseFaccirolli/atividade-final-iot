import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);

  // Novos estados para o desafio
  const [modoAutomatico, setModoAutomatico] = useState(null);
  const [limiteLuz, setLimiteLuz] = useState(null);
  const [novoLimite, setNovoLimite] = useState("");

  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function atualizarDados() {
    if (ocupado.current) return;

    ocupado.current = true;

    try {
      const [
        respostaLED,
        respostaLDR,
        respostaModo,
        respostaLimite,
      ] = await Promise.all([
        api.getLED(),
        api.getLuminosidade(),
        api.getModoAutomatico(),
        api.getLimiteLuz(),
      ]);

      const valorLED = String(respostaLED.data.value)
        .trim()
        .toLowerCase();

      const valorLDR = Number(respostaLDR.data.value);

      const valorModo = String(respostaModo.data.value)
        .trim()
        .toLowerCase();

      const valorLimite = Number(respostaLimite.data.value);

      if (valorLED === "true" || valorLED === "false") {
        setEstadoLed(valorLED === "true");
      }

      if (
        Number.isFinite(valorLDR) &&
        valorLDR >= 0 &&
        valorLDR <= 100
      ) {
        setLuminosidade(valorLDR);
      }

      if (valorModo === "true" || valorModo === "false") {
        setModoAutomatico(valorModo === "true");
      }

      if (
        Number.isInteger(valorLimite) &&
        valorLimite >= 0 &&
        valorLimite <= 100
      ) {
        setLimiteLuz(valorLimite);
      }

      setMensagem("Dados sincronizados");
    } catch {
      setMensagem("Não foi possível consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  useEffect(() => {
    atualizarDados();

    const intervalo = setInterval(atualizarDados, 3000);

    return () => clearInterval(intervalo);
  }, []);

  // Controle manual do LED
  async function alternarLed() {
    if (
      ocupado.current ||
      estadoLed === null ||
      modoAutomatico !== false
    ) {
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    const novoEstado = !estadoLed;

    try {
      await api.toggleLED({ value: String(novoEstado) });

      setEstadoLed(novoEstado);
      setMensagem("Comando enviado.");
    } catch {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // Ativa ou desativa o modo automático
  async function alternarModo() {
    if (ocupado.current || modoAutomatico === null) return;

    ocupado.current = true;
    setEnviando(true);

    const novoModo = !modoAutomatico;

    try {
      await api.setModoAutomatico({
        value: String(novoModo),
      });

      setModoAutomatico(novoModo);

      setMensagem(
        novoModo
          ? "Modo automático ativado."
          : "Modo automático desativado."
      );
    } catch {
      setMensagem("Não foi possível alterar o modo.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  // Envia o limite configurado pelo usuário
  async function salvarLimite(event) {
    event.preventDefault();

    if (ocupado.current) return;

    // Evita que o campo vazio seja interpretado como zero
    if (novoLimite.trim() === "") {
      setMensagem("Informe um limite entre 0 e 100.");
      return;
    }

    const valor = Number(novoLimite);

    if (!Number.isInteger(valor) || valor < 0 || valor > 100) {
      setMensagem("O limite deve ser um número inteiro entre 0 e 100.");
      return;
    }

    ocupado.current = true;
    setEnviando(true);

    try {
      await api.setLimiteLuz({
        value: String(valor),
      });

      setLimiteLuz(valor);
      setNovoLimite("");
      setMensagem("Limite de luminosidade atualizado.");
    } catch {
      setMensagem("Não foi possível atualizar o limite.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      <a className="atalho" href="#conteudo">
        Ir para o conteúdo principal
      </a>

      <header className="topo">
        <h1>Controle de iluminação IoT</h1>
        <p>Controle do LED e monitoramento da luminosidade.</p>
      </header>

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <section className="card" aria-labelledby="secao-led">
          <h2 id="secao-led">Controle do LED</h2>

          <p role="status" aria-live="polite">
            Estado atual:{" "}
            <strong>
              {estadoLed === null
                ? "Aguardando leitura"
                : estadoLed
                  ? "Ligado"
                  : "Desligado"}
            </strong>
          </p>

          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            disabled={
              enviando ||
              estadoLed === null ||
              modoAutomatico !== false
            }
            className="botao-principal"
          >
            Alternar LED
          </button>

          <p>
            {modoAutomatico === null
              ? "Aguardando sincronização do modo."
              : modoAutomatico
                ? "Controle manual indisponível: o modo automático está ativo."
                : estadoLed === null
                  ? "Aguardando sincronização do LED."
                  : estadoLed
                    ? "Pressione para desligar."
                    : "Pressione para ligar."}
          </p>
        </section>

        <section className="card" aria-labelledby="secao-ldr">
          <h2 id="secao-ldr">Luminosidade</h2>

          <p>
            Valor atual:{" "}
            <strong>
              {luminosidade === null
                ? "Aguardando leitura"
                : `${luminosidade}%`}
            </strong>
          </p>

          <p>
            Ambiente:{" "}
            <strong>
              {luminosidade === null || limiteLuz === null
                ? "Não identificado"
                : luminosidade < limiteLuz
                  ? "Escuro"
                  : "Claro"}
            </strong>
          </p>
        </section>

        <section className="card" aria-labelledby="secao-automatico">
          <h2 id="secao-automatico">Modo automático</h2>

          <p role="status" aria-live="polite">
            Modo automático:{" "}
            <strong>
              {modoAutomatico === null
                ? "Aguardando leitura"
                : modoAutomatico
                  ? "Ativado"
                  : "Desativado"}
            </strong>
          </p>

          <button
            type="button"
            onClick={alternarModo}
            aria-pressed={modoAutomatico === true}
            disabled={enviando || modoAutomatico === null}
            className="botao-principal"
          >
            Alternar modo automático
          </button>

          <p>
            {modoAutomatico === null
              ? "Aguardando sincronização."
              : modoAutomatico
                ? "Pressione para voltar ao modo manual."
                : "Pressione para ativar o modo automático."}
          </p>

          <p>
            Limite atual:{" "}
            <strong>
              {limiteLuz === null
                ? "Aguardando leitura"
                : `${limiteLuz}%`}
            </strong>
          </p>

          <p>
            No modo automático, o LED liga quando a luminosidade
            fica abaixo do limite.
          </p>

          <form onSubmit={salvarLimite} className="formulario-limite">
            <label htmlFor="limite">
              Novo limite de luminosidade: de 0 a 100
            </label>

            <input
              id="limite"
              type="number"
              min="0"
              max="100"
              step="1"
              value={novoLimite}
              onChange={(event) => setNovoLimite(event.target.value)}
              required
            />

            <button
              type="submit"
              disabled={enviando}
              className="botao-principal"
            >
              Salvar limite
            </button>
          </form>
        </section>

        <p className="mensagem" role="status" aria-live="polite">
          {mensagem}
        </p>
      </main>
    </>
  );
}

export default App;