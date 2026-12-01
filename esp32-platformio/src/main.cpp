#include<Arduino.h>
#include"AdafruitIO_WiFi.h"
#include"secrets.h"

// Pinos do circuito
const int LED_PIN = 14;
const int BOTAO_PIN = 27;
const int LDR_PIN = 34;

// Conexão com o Adafruit IO
AdafruitIO_WiFi io(IO_USERNAME, IO_KEY, WIFI_SSID, WIFI_PASS);
AdafruitIO_Feed *feedEstadoLed = io.feed("estadoled");
AdafruitIO_Feed *feedLuminosidade = io.feed("luminosidade");

// [DESAFIO FINAL] Feeds do modo automático
AdafruitIO_Feed *feedModoAutomatico = io.feed("modoautomatico");
AdafruitIO_Feed *feedLimiteLuz = io.feed("limiteluz");

// Estado compartilhado do LED
bool estadoLed = false;

// Controle de debounce do botão
int ultimaLeituraBotao = HIGH;
int estadoBotaoEstavel = HIGH;
unsigned long ultimaMudancaBotao = 0;
const unsigned long TEMPO_DEBOUNCE = 50;

// Controle do envio periódico do LDR
unsigned long ultimoEnvioLdr = 0;
const unsigned long INTERVALO_LDR = 3000;
int luminosidadeAnterior = -1;

// [DESAFIO FINAL] Estado do modo automático
bool modoAutomatico = false;
int limiteLuz = 30;
int ultimaLuminosidade = -1;

// Protótipos das funções
void handleEstadoLed(AdafruitIO_Data *data);
void atualizarLed();
void publicarEstadoLed();
void verificarBotao();
int lerLuminosidadePercentual();

// [DESAFIO FINAL] Protótipos
void handleModoAutomatico(AdafruitIO_Data *data);
void handleLimiteLuz(AdafruitIO_Data *data);
void avaliarModoAutomatico();

void setup()
{
    Serial.begin(115200);

    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);
    pinMode(BOTAO_PIN, INPUT_PULLUP);

    // ADC de 12 bits: valores de 0 a 4095
    analogReadResolution(12);
    pinMode(LDR_PIN, INPUT);

    // Registra a callback que recebe comandos remotos
    feedEstadoLed->onMessage(handleEstadoLed);

    // [DESAFIO FINAL] Callbacks do modo automático e do limite
    feedModoAutomatico->onMessage(handleModoAutomatico);
    feedLimiteLuz->onMessage(handleLimiteLuz);

    Serial.println("Conectando ao Adafruit IO...");
    io.connect();

    while (io.status() < AIO_CONNECTED)
    {
        Serial.print(".");
        delay(500);
    }

    Serial.println();
    Serial.println(io.statusText());

    // Recupera o último estado armazenado no feed
    // [DESAFIO FINAL] Recupera modo e limite armazenados
    feedModoAutomatico->get();
    feedLimiteLuz->get();

    feedEstadoLed->get();
}

void loop()
{
    // Mantém a comunicação ativa e processa mensagens
    io.run();
    verificarBotao();

    // Realiza uma nova leitura a cada 3 segundos
    if (millis() - ultimoEnvioLdr >= INTERVALO_LDR)
    {
        ultimoEnvioLdr = millis();
        int luminosidadeAtual = lerLuminosidadePercentual();

        Serial.print("Luminosidade: ");
        Serial.print(luminosidadeAtual);
        Serial.println("%");

        // [DESAFIO FINAL] Guarda a leitura e aplica o modo automático
        ultimaLuminosidade = luminosidadeAtual;
        avaliarModoAutomatico();

        // Publica somente quando o valor se alterar
        if (luminosidadeAtual != luminosidadeAnterior)
        {
            if (feedLuminosidade->save(luminosidadeAtual))
            {
                luminosidadeAnterior = luminosidadeAtual;
            }
        }
    }
}

// Callback: recebe um comando publicado no feed estadoled
void handleEstadoLed(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    // [DESAFIO FINAL] No modo automático, comandos manuais diferentes do estado atual são ignorados
    if (modoAutomatico && (valorRecebido == "true" || valorRecebido == "false") &&
        (valorRecebido == "true") != estadoLed)
    {
        Serial.println("Modo automático ativo: comando manual ignorado.");
        publicarEstadoLed();
        return;
    }

    if (valorRecebido == "true")
    {
        estadoLed = true;
    }
    else if (valorRecebido == "false")
    {
        estadoLed = false;
    }
    else
    {
        Serial.println("Valor recebido não reconhecido.");
        return;
    }

    // Atualiza o LED sem publicar novamente o comando recebido
    atualizarLed();
    Serial.print("Estado recebido: ");
    Serial.println(valorRecebido);
}

void atualizarLed()
{
    digitalWrite(LED_PIN, estadoLed ? HIGH : LOW);
}

void publicarEstadoLed()
{
    // String evita o warning de conversão de literal para char*
    String valor = estadoLed ? "true" : "false";

    if (feedEstadoLed->save(valor))
    {
        Serial.print("Estado enviado: ");
        Serial.println(valor);
    }
    else
    {
        Serial.println("Não foi possível publicar o estado.");
    }
}

void verificarBotao()
{
    int leituraAtual = digitalRead(BOTAO_PIN);

    // Registra o instante em que a leitura se alterou
    if (leituraAtual != ultimaLeituraBotao)
    {
        ultimaMudancaBotao = millis();
        ultimaLeituraBotao = leituraAtual;
    }

    // Aceita apenas alterações estáveis por 50 ms
    if (millis() - ultimaMudancaBotao >= TEMPO_DEBOUNCE)
    {
        if (leituraAtual != estadoBotaoEstavel)
        {
            estadoBotaoEstavel = leituraAtual;

            // INPUT_PULLUP: LOW indica pressionamento
            // [DESAFIO FINAL] No modo automático o botão físico é ignorado
            if (estadoBotaoEstavel == LOW && modoAutomatico)
            {
                Serial.println("Modo automático ativo: botão físico ignorado.");
            }
            else if (estadoBotaoEstavel == LOW)
            {
                estadoLed = !estadoLed;
                atualizarLed();
                publicarEstadoLed();
            }
        }
    }
}

int lerLuminosidadePercentual()
{
    // Lê o sinal analógico do divisor de tensão
    int leitura = analogRead(LDR_PIN);

    // Converte a escala do ADC para 0 a 100
    int percentual = map(leitura, 0, 4095, 0, 100);
    return constrain(percentual, 0, 100);
}



// [DESAFIO FINAL] Callback: recebe true/false do feed modoautomatico
void handleModoAutomatico(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        modoAutomatico = true;
    }
    else if (valorRecebido == "false")
    {
        modoAutomatico = false;
    }
    else
    {
        Serial.println("Valor de modo automático não reconhecido.");
        return;
    }

    Serial.print("Modo automático: ");
    Serial.println(valorRecebido);

    // Aplica a regra imediatamente ao ativar
    avaliarModoAutomatico();
}

// [DESAFIO FINAL] Callback: recebe o limite (0 a 100) do feed limiteluz
void handleLimiteLuz(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();

    bool numerico = valorRecebido.length() > 0;
    for (unsigned int i = 0; i < valorRecebido.length(); i++)
    {
        if (!isDigit(valorRecebido[i]))
        {
            numerico = false;
        }
    }

    if (!numerico)
    {
        Serial.println("Valor de limite não reconhecido.");
        return;
    }

    limiteLuz = constrain(valorRecebido.toInt(), 0, 100);
    Serial.print("Limite de luz: ");
    Serial.println(limiteLuz);

    avaliarModoAutomatico();
}

// [DESAFIO FINAL] Liga o LED abaixo do limite e desliga no limite ou acima.
// Publica em estadoled somente quando o estado muda.
void avaliarModoAutomatico()
{
    if (!modoAutomatico || ultimaLuminosidade < 0)
    {
        return;
    }

    bool deveLigar = ultimaLuminosidade < limiteLuz;

    if (deveLigar != estadoLed)
    {
        estadoLed = deveLigar;
        atualizarLed();
        publicarEstadoLed();
    }
}
