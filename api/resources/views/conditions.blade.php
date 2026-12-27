@php($app = config('app.name'))
<x-page title="Conditions d'utilisation">
    <h1>Les règles du jeu</h1>
    <p class="muted">Conditions d'utilisation · Dernière mise à jour : 28 décembre 2026</p>

    <div class="card lime">
        <p class="lead"><strong>En bref :</strong> {{ $app }} sert à organiser des soirées entre gens qui se respectent. Tu es responsable de ce que tu écris et de ce que tu publies. Pas de haine, pas de harcèlement, pas de photo de quelqu'un contre son gré. Sinon, on retire le contenu et on ferme le compte.</p>
    </div>

    <h2>Qui propose {{ $app }}</h2>
    <p>{{ $app }} est édité par <x-editor part="name" />. Pour nous écrire : <x-editor part="contact" />.</p>
    <p>En créant un compte, en répondant à une invitation, en écrivant un message ou en ajoutant une photo, tu acceptes ces conditions.</p>

    <h2>Qui peut l'utiliser</h2>
    <p>Pour créer un compte, il faut avoir au moins 15 ans, ou l'accord d'un parent. Un compte est personnel : ne laisse personne d'autre l'utiliser.</p>

    <h2 id="interdits">Ce qui est interdit</h2>
    <p>{{ $app }} ne tolère aucun contenu choquant ni aucun comportement abusif. Il est interdit d'écrire, de publier ou d'organiser :</p>
    <ul>
        <li>des propos haineux ou discriminatoires (origine, religion, sexe, orientation, handicap…) ;</li>
        <li>des insultes, du harcèlement, des menaces, ou une incitation à se faire du mal ;</li>
        <li>des contenus sexuels ou pornographiques, et tout contenu sexuel qui concerne un mineur ;</li>
        <li>des images de violence, ou l'éloge de la violence ou du terrorisme ;</li>
        <li>la photo ou les informations privées de quelqu'un qui n'est pas d'accord ;</li>
        <li>des arnaques, du démarchage, ou la vente de produits illégaux ;</li>
        <li>ce qui ne t'appartient pas et que tu n'as pas le droit de partager ;</li>
        <li>ce qui abîme le service : robots, envois en masse, tentatives d'accès aux soirées des autres.</li>
    </ul>

    <h2>Signaler, et ce qu'on fait</h2>
    <p>Dans l'appli, tu peux signaler un message, une photo ou une soirée, masquer quelqu'un, et bloquer un invité si tu organises. Certains mots sont refusés dès l'envoi.</p>
    <p>On examine chaque signalement. Si les règles ne sont pas respectées, on retire le contenu, et on peut exclure son auteur : son compte est fermé, et ce qu'il a créé ne s'ouvre plus. On prévient les autorités quand la loi le demande.</p>
    <p>Tu penses qu'on s'est trompé, ou tu veux signaler autre chose (une liste d'envies, un tirage, un cadeau commun) ? Écris-nous à l'adresse plus haut.</p>

    <h2>Ce que tu publies reste à toi</h2>
    <p>Tes textes et tes photos t'appartiennent. Tu nous autorises seulement à les stocker et à les montrer aux personnes concernées, le temps que tu les laisses sur {{ $app }}. On ne les utilise pas pour autre chose.</p>

    <h2>L'argent</h2>
    <p>{{ $app }} ne touche jamais à l'argent. Pour une cagnotte ou un cadeau commun, on note qui met combien, et on affiche le lien ou le numéro donné par l'organisateur. Le paiement se passe ailleurs, entre vous : vérifie à qui tu envoies ta part.</p>

    <h2>Les soirées</h2>
    <p>L'organisateur est responsable de sa soirée : le lieu, la sécurité, le voisinage, ce qui s'y passe. {{ $app }} fournit l'invitation, pas la soirée.</p>

    <h2>Le service</h2>
    <p>{{ $app }} est gratuit. On fait de notre mieux pour qu'il marche bien, sans pouvoir garantir qu'il n'y aura jamais de panne ni d'erreur. Garde une copie des photos auxquelles tu tiens. Rien ici ne retire les droits que la loi te donne.</p>

    <h2>Partir</h2>
    <p>Tu peux supprimer ton compte quand tu veux, dans l'appli ou <a href="{{ route('account.deletion') }}">sur cette page</a>. Ce qu'on garde, et combien de temps, est expliqué dans la page <a href="{{ route('privacy') }}">Confidentialité</a>.</p>

    <h2>Changements et droit applicable</h2>
    <p>Si ces règles changent sur un point important, on te le dira dans l'appli. Le droit français s'applique, avec les règles de protection du pays où tu vis.</p>
</x-page>
