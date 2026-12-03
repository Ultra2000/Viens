<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/**
 * Une ligne du fil d'activité de l'organisateur : « Sarah vient », « Yanis participe 15 € »…
 * Le texte est préparé à l'envoi (App\Support\Activity) et enregistré tel quel en base.
 */
class ActivityNotification extends Notification
{
    /**
     * @param  array{key: string, kind: string, title: string, detail: string, actor: array{name: string, initials: string, color: string}, href: string}  $activity
     */
    public function __construct(public array $activity) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return $this->activity;
    }
}
