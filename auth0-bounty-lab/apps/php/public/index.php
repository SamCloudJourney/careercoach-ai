<?php
declare(strict_types=1);
require __DIR__ . '/../vendor/autoload.php';

use Auth0\SDK\API\Management\Wrapper\ManagementClient;
use Auth0\SDK\API\Management\Wrapper\ManagementClientOptions;
use Auth0\SDK\Auth0;
use Auth0\SDK\Configuration\SdkConfiguration;

$configuration = new SdkConfiguration(
    domain: getenv('AUTH0_DOMAIN'),
    clientId: getenv('AUTH0_CLIENT_ID'),
    clientSecret: getenv('AUTH0_CLIENT_SECRET'),
    cookieSecret: getenv('AUTH0_COOKIE_SECRET'),
    redirectUri: getenv('APP_BASE_URL') . '/callback',
    cookieSecure: true,
);
$auth0 = new Auth0($configuration);
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

switch ($path) {
    case '/login':
        header('Location: ' . $auth0->login());
        exit;
    case '/callback':
        try {
            if (null !== $auth0->getExchangeParameters()) {
                $auth0->exchange();
            }
        } catch (Throwable $e) {
            http_response_code(401);
            header('Content-Type: text/plain');
            echo get_class($e), ': ', $e->getMessage();
            exit;
        }
        header('Location: /');
        exit;
    case '/logout':
        header('Location: ' . $auth0->logout(getenv('APP_BASE_URL')));
        exit;
    case '/api/me':
        $session = $auth0->getCredentials();
        header('Content-Type: application/json');
        if (null === $session) {
            http_response_code(401);
        }
        echo json_encode(['sub' => $session?->user['sub'] ?? null]);
        exit;
    case '/mgmt':
        $client = new ManagementClient(new ManagementClientOptions(
            domain: getenv('AUTH0_DOMAIN'),
            clientId: getenv('AUTH0_CLIENT_ID'),
            clientSecret: getenv('AUTH0_CLIENT_SECRET'),
        ));
        header('Content-Type: application/json');
        echo json_encode($client->users->get((string) ($_GET['id'] ?? 'auth0|alice')));
        exit;
    default:
        $session = $auth0->getCredentials();
        echo null === $session
            ? '<a id="login" href="/login">Log in</a>'
            : '<p id="sub">' . htmlspecialchars((string) ($session->user['sub'] ?? '')) . '</p><a id="logout" href="/logout">Log out</a>';
}
