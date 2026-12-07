const message = "uuid authorName fromSupport body createdAt";

module.exports = {
  notifications: `subscription SupportNotifications {
    supportNotifications { uuid organizationUuid organizationName preview }
  }`,
  threads: `subscription SupportThreads {
    supportThreads { uuid name }
  }`,
  messages: `subscription SupportMessages($organizationId: ID!) {
    supportMessages(organizationId: $organizationId) {
      messages { ${message} }
      hasMore
    }
  }`,
  history: `query SupportHistory($organizationId: ID!, $before: ID!) {
    supportHistory(organizationId: $organizationId, before: $before) {
      messages { ${message} }
      hasMore
    }
  }`,
  send: `mutation SendSupportMessage($organizationId: ID!, $body: String!, $clientId: ID!) {
    sendSupportMessage(organizationId: $organizationId, body: $body, clientId: $clientId) {
      ${message}
    }
  }`,
};
