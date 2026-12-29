@php($app = config('app.name'))
<x-page title="Confidentialité">
    <h1>Ce que {{ $app }} garde, et pourquoi</h1>
    <p class="muted">Dernière mise à jour : 28 décembre 2026</p>

    <div class="card lime">
        <p class="lead"><strong>En bref :</strong> on garde juste ce qu'il faut pour que ta soirée marche. Pas de pub, pas de revente, pas de pistage. Tes invités peuvent répondre sans appli ni compte. Et tu peux tout supprimer depuis ton profil.</p>
    </div>

    <h2>Qui s'occupe de tes données</h2>
    <p>
        {{ $app }} est édité par <x-editor part="name" />.
        Pour toute question sur tes données : <x-editor part="contact" />.
    </p>

    <h2>Ce qu'on garde</h2>
    <p><strong>Si tu as un compte</strong>, parce que tu organises ou que tu as répondu depuis l'appli (elle crée alors un compte avec ton prénom, pour te prévenir et garder la soirée dans « Mes soirées ») :</p>
    <ul>
        <li>ton prénom, et ton e-mail si tu l'ajoutes pour retrouver ton compte ;</li>
        <li>ce que tu crées : soirées (titre, date, lieu, adresse, affiche et sa photo si tu en mets une), listes de choses à ramener, sondages de dates, messages, tirages au sort, listes d'envies, cadeaux communs ;</li>
        <li>l'identifiant de notifications de ton téléphone, si tu les acceptes.</li>
    </ul>
    <p><strong>Si tu es invité</strong>, avec ou sans compte :</p>
    <ul>
        <li>le prénom que tu donnes, ta réponse, tes accompagnants, ce que tu ramènes, tes votes ;</li>
        <li>ton e-mail seulement si tu le laisses, pour recevoir les infos de la soirée ;</li>
        <li>tes messages dans la discussion, tes photos, tes envies et réservations de cadeaux, la somme que tu promets pour un cadeau commun.</li>
    </ul>
    <p><strong>{{ $app }} ne touche jamais à l'argent</strong> : pour un cadeau commun, on note seulement qui met combien. L'organisateur peut donner un lien de paiement ou un numéro Mobile Money pour recevoir les parts : il n'est montré qu'à ceux qui participent ou qui viennent. Aucune carte ni aucun compte bancaire n'est demandé.</p>
    <p><strong>Pour protéger le service</strong>, l'adresse IP sert à limiter les essais (codes de soirée tentés au hasard, envois trop nombreux). Elle est oubliée au plus tard après 24 heures, et jamais reliée à ton prénom.</p>

    <h2>Qui voit quoi</h2>
    <ul>
        <li>Une soirée n'est visible qu'avec son lien d'invitation, long et impossible à deviner, ou avec un code court que l'organisateur peut changer ou couper.</li>
        <li>L'adresse exacte n'est montrée qu'aux invités qui viennent (et, si l'organisateur le demande, après sa validation).</li>
        <li>Les photos ne s'ouvrent que par des liens qui expirent. Celle de l'affiche, si l'organisateur en met une, apparaît aussi dans l'aperçu du lien d'invitation (WhatsApp, SMS…).</li>
        <li>Dans un tirage au sort, seul toi vois à qui tu offres.</li>
        <li>La personne fêtée ne voit pas le cadeau commun préparé pour elle.</li>
    </ul>

    <h2>Signaler, masquer, bloquer</h2>
    <p>Tu peux signaler un message, une photo ou une soirée : on l'examine, et l'organisateur est prévenu, sans savoir par qui (sauf si c'est lui qu'on signale). Ce qui ne respecte pas nos <a href="{{ route('terms') }}">conditions d'utilisation</a> est retiré, et on peut fermer le compte de son auteur. Tu peux masquer quelqu'un : tu ne vois plus ses messages ni ses photos, et il ne le sait pas. L'organisateur peut retirer un invité ou le bloquer ; on garde alors son prénom et de quoi reconnaître son appareil ou son compte, jusqu'au déblocage ou à la suppression de la soirée.</p>

    <h2>Pourquoi</h2>
    <p>Uniquement pour faire marcher ce que tu utilises : afficher la soirée, prévenir les invités et la leur rappeler la veille, envoyer les notifications que tu as acceptées. C'est l'exécution du service que tu demandes. Les e-mails ne servent qu'à la soirée concernée, avec un lien pour ne plus les recevoir. Jamais de pub.</p>

    <h2>Avec qui c'est partagé</h2>
    <p>Personne ne nous achète tes données. Seuls quelques prestataires techniques nous aident à faire tourner le service, sans pouvoir s'en servir pour eux-mêmes :</p>
    <ul>
        <li>notre hébergeur, qui garde la base de données et les photos ;</li>
        <li>le service d'envoi d'e-mails ;</li>
        <li>Expo, puis Apple ou Google, pour acheminer les notifications vers ton téléphone.</li>
    </ul>

    <h2>Combien de temps</h2>
    <ul>
        <li>Ton compte et ce que tu as créé : jusqu'à ce que tu supprimes ton compte, ou l'élément.</li>
        <li>Les photos d'une soirée : un an après la date de la soirée, elles sont effacées. L'organisateur et les invités qui ont laissé leur e-mail sont prévenus un mois avant. Seules les photos que l'organisateur a mises dans l'album souvenir restent, jusqu'à la suppression de la soirée. La photo de l'affiche reste jusqu'à ce que l'organisateur la retire ou supprime la soirée.</li>
        <li>Une soirée, avec ses réponses et messages : jusqu'à ce que l'organisateur la supprime ou supprime son compte.</li>
        <li>Les signalements, avec une copie du texte signalé : un an.</li>
        <li>Les liens et codes de connexion par e-mail : ils ne marchent que 30 minutes, puis sont effacés à la demande suivante.</li>
    </ul>

    <h2>Tes droits</h2>
    <p>Tu peux consulter, corriger ou supprimer tes données, et t'opposer à leur utilisation.</p>
    <ul>
        <li><strong>Supprimer ton compte</strong> : dans l'appli, Mon profil, puis « Supprimer mon compte ». Ou, sans l'appli, <a href="{{ route('account.deletion') }}">sur cette page</a>. Tes soirées, photos, tirages, listes et cadeaux communs sont effacés tout de suite. Tes réponses aux soirées des autres restent dans leur liste d'invités, mais détachées de ton compte et sans e-mail.</li>
        <li><strong>Ne plus recevoir d'e-mails</strong> : le lien en bas de chaque e-mail.</li>
        <li><strong>Pour le reste</strong>, par exemple effacer une réponse donnée sans compte, écris-nous à l'adresse plus haut. On répond sous un mois.</li>
    </ul>
    <p>Si tu penses que tes droits ne sont pas respectés, tu peux aussi saisir la CNIL (<a href="https://www.cnil.fr">cnil.fr</a>).</p>

    <h2>Âge</h2>
    <p>Pour créer un compte, il faut avoir au moins 15 ans, ou l'accord d'un parent.</p>

    <h2>Changements</h2>
    <p>Si cette page change sur un point important, on te le dira dans l'appli.</p>
</x-page>
