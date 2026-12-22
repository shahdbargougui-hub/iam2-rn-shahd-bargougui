#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

// The only line to change: the same value as STUDENT_ID in src/lib/config.ts.
const char* STUDENT_ID = "shahd-bargougui";

const char* WIFI_SSID = "Wokwi-GUEST";
const char* MQTT_HOST = "broker.hivemq.com";
const int MQTT_PORT = 1883;
const int DHT_PIN = 15;
const int LED_PIN = 2;
const unsigned long PUBLISH_EVERY_MS = 5000;

WiFiClient net;
PubSubClient mqttClient(net);
DHT dht(DHT_PIN, DHT22);
unsigned long lastPublish = 0;
bool ledOn = false;

String topic(const char* suffix) {
  return String("iset/iam2/") + STUDENT_ID + "/" + suffix;
}

void publishLedState() {
  // Retained: an app that connects later receives the current LED state at once.
  mqttClient.publish(topic("state/led").c_str(), ledOn ? "on" : "off", true);
}

void onMessage(char* receivedTopic, byte* payload, unsigned int length) {
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  if (String(receivedTopic) == topic("cmd/led") && (message == "on" || message == "off")) {
    ledOn = message == "on";
    digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
    publishLedState();
    Serial.println("LED " + message);
  }
}

void connectMqtt() {
  while (!mqttClient.connected()) {
    String clientId = String("esp32-") + STUDENT_ID;
    // Last Will: if the connection drops, the broker publishes "offline" (retained) for us.
    if (mqttClient.connect(clientId.c_str(), topic("status").c_str(), 1, true, "offline")) {
      mqttClient.publish(topic("status").c_str(), "online", true);
      mqttClient.subscribe(topic("cmd/led").c_str(), 1);
      publishLedState();
      Serial.println("MQTT connected as " + clientId);
    } else {
      Serial.print("MQTT connection failed, state ");
      Serial.println(mqttClient.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  dht.begin();

  WiFi.begin(WIFI_SSID, "", 6);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
  }
  Serial.println("WiFi connected");

  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(onMessage);
}

void loop() {
  if (!mqttClient.connected()) {
    connectMqtt();
  }
  mqttClient.loop();

  if (millis() - lastPublish >= PUBLISH_EVERY_MS) {
    lastPublish = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      // ts: seconds since the device started (the device has no clock).
      String json = "{\"t\":" + String(t, 1) + ",\"h\":" + String(h, 1) + ",\"ts\":" + String(millis() / 1000) + "}";
      mqttClient.publish(topic("sensors").c_str(), json.c_str());
      Serial.println("Published " + json);
    }
  }
  delay(10);
}
